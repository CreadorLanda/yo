import { BatchedMesh, Color, LinearFilter, Mesh, NoToneMapping, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, UnsignedByteType, Vector2, WebGLRenderTarget, type BufferGeometry, type PerspectiveCamera, type WebGLRenderer } from 'three';
import type { Placed } from '../seen.ts';
import type { WorldLight } from './light.ts';
import type { WorldThings } from './things.ts';

/** Something with a line around it: how strong it is, and what is in it. */
export type Line = { color: Color; much: number; of: Set<Placed> };

/** All that has the same line, in one or two calls. */
class Shade {
  readonly scene = new Scene();
  private meshes: { leaf: BatchedMesh | null; body: BatchedMesh | null } = { leaf: null, body: null };
  private parts: { it: Placed; mesh: BatchedMesh; id: number }[] = [];
  private key = '';
  constructor(
    private readonly things: WorldThings,
    private readonly light: WorldLight,
  ) {}
  /** The shapes of these ones, as they are drawn now. */
  hold(all: Set<Placed>) {
    const { things, light } = this;
    const forms = [...all].flatMap((it) => things.forms(it).map((f) => ({ it, ...f })));
    const key = forms.map((f) => f.shape.id).join();
    if (key !== this.key || this.parts.length !== forms.length || forms.some((f, i) => this.parts[i].it !== f.it)) {
      this.key = key;
      this.drop();
      for (const leaf of [true, false]) {
        const of = forms.filter((f) => f.leaf === leaf);
        if (!of.length) continue;
        const shapes = new Map<BufferGeometry, number>();
        let [points, corners] = [0, 0];
        for (const { shape } of of) {
          if (shapes.has(shape)) continue;
          shapes.set(shape, -1);
          points += shape.getAttribute('position').count;
          corners += shape.getIndex()!.count;
        }
        const mesh = new BatchedMesh(of.length, points, corners, light.shade(leaf ? 'leaf' : 'body'));
        mesh.frustumCulled = false;
        mesh.sortObjects = false;
        for (const shape of shapes.keys()) shapes.set(shape, mesh.addGeometry(shape));
        for (const { shape } of of) mesh.addInstance(shapes.get(shape)!);
        this.meshes[leaf ? 'leaf' : 'body'] = mesh;
        this.scene.add(mesh);
      }
      const next = { leaf: 0, body: 0 };
      this.parts = forms.map((f) => {
        const kind = f.leaf ? 'leaf' : 'body';
        return { it: f.it, mesh: this.meshes[kind]!, id: next[kind]++ };
      });
    }
    for (const { it, mesh, id } of this.parts) mesh.setMatrixAt(id, things.where(it));
  }
  drop() {
    for (const m of [this.meshes.leaf, this.meshes.body]) {
      m?.removeFromParent();
      m?.dispose();
    }
    this.meshes = { leaf: null, body: null };
    this.parts = [];
  }
}

const SCREEN = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
/**
 * A soft line around things that are chosen, over everything that is in front of them. They are drawn once more, in one flat
 * colour, and the line is where that colour ends. It is only for the editor: a game that wants to show something makes it shine.
 */
export class Outline {
  private readonly shades: Shade[] = [];
  private readonly mask: WebGLRenderTarget;
  private readonly quad: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly flat = new Scene();
  private readonly eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly size = new Vector2();
  constructor(
    private readonly things: WorldThings,
    private readonly light: WorldLight,
  ) {
    this.mask = new WebGLRenderTarget(4, 4, { minFilter: LinearFilter, magFilter: LinearFilter, type: UnsignedByteType, samples: 4, depthBuffer: false });
    this.quad = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { mask: { value: this.mask.texture }, step0: { value: new Vector2() }, color: { value: new Color() }, much: { value: 1 } },
        vertexShader: SCREEN,
        fragmentShader: /* glsl */ `
          varying vec2 u;uniform sampler2D mask;uniform vec2 step0;uniform vec3 color;uniform float much;
          void main(){
            float here=texture2D(mask,u).r,near=0.;
            for(int i=0;i<16;i++){
              float a=float(i)*.3926991;vec2 d=vec2(cos(a),sin(a))*step0;
              near=max(near,texture2D(mask,u+d).r);near=max(near,texture2D(mask,u+d*.55).r);
            }
            float line=near*(1.-here);
            gl_FragColor=vec4(color,(line+here*.07)*much);
            if(gl_FragColor.a<.004)discard;
          }`,
      }),
    );
    this.quad.frustumCulled = false;
    this.flat.add(this.quad);
  }
  /** Draws them over what was just drawn. `wide` is in points of the screen. */
  draw(gl: WebGLRenderer, camera: PerspectiveCamera, lines: readonly Line[], wide = 2) {
    const { mask, quad, shades } = this;
    if (!lines.some((l) => l.of.size)) return;
    gl.getDrawingBufferSize(this.size);
    if (mask.width !== this.size.x || mask.height !== this.size.y) mask.setSize(this.size.x, this.size.y);
    const [clear, tone, auto] = [gl.getClearAlpha(), gl.toneMapping, gl.autoClear];
    const shadow = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false;
    gl.toneMapping = NoToneMapping;
    const u = quad.material.uniforms;
    const r = wide * gl.getPixelRatio();
    (u.step0.value as Vector2).set(r / this.size.x, r / this.size.y);
    lines.forEach((l, i) => {
      if (!l.of.size) return;
      const shade = (shades[i] ??= new Shade(this.things, this.light));
      shade.hold(l.of);
      gl.setRenderTarget(mask);
      gl.setClearColor(0, 0);
      gl.autoClear = true;
      gl.render(shade.scene, camera);
      gl.setRenderTarget(null);
      gl.autoClear = false;
      (u.color.value as Color).copy(l.color);
      u.much.value = l.much;
      gl.render(this.flat, this.eye);
    });
    gl.setClearColor(0, clear);
    gl.toneMapping = tone;
    gl.autoClear = auto;
    gl.shadowMap.autoUpdate = shadow;
  }
  drop() {
    // Each line is made when it is first asked for, and the second one may have been the only one.
    for (const s of this.shades) (s as Shade | undefined)?.drop();
    this.mask.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
  }
}
