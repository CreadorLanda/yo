// What never changes is painted once, when the game opens: the clouds, the earth
// with its chalk lines, and the long shadows of the houses.
import {
  Camera,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoBlending,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderTarget,
  type Object3D,
  type WebGLRenderer,
} from 'three';

/** The patch of ground that is painted in detail: x from -16 to 16, z from -9 to 31. */
export const PATCH = { x: 16, z0: -9, z: 40 };
const FULL = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';

export class Painter {
  private scene = new Scene();
  private cam = new Camera();
  private quad = new Mesh(new PlaneGeometry(2, 2));
  private made: WebGLRenderTarget[] = [];
  constructor(private gl: WebGLRenderer) {
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  target(w: number, h: number, mip = false, samples = 0) {
    const t = new WebGLRenderTarget(w, h, {
      depthBuffer: false,
      samples,
      generateMipmaps: mip,
      minFilter: mip ? LinearMipmapLinearFilter : LinearFilter,
      magFilter: LinearFilter,
    });
    if (mip) t.texture.anisotropy = Math.min(8, this.gl.capabilities.getMaxAnisotropy());
    this.made.push(t);
    return t;
  }
  paint(to: WebGLRenderTarget, frag: string, uniforms: Record<string, { value: unknown }>) {
    const m = new ShaderMaterial({ vertexShader: FULL, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
    this.quad.material = m;
    this.draw(to, this.scene);
    m.dispose();
  }
  private draw(to: WebGLRenderTarget, s: Scene) {
    const g = this.gl,
      was = g.getRenderTarget();
    g.setRenderTarget(to);
    g.render(s, this.cam);
    g.setRenderTarget(was);
  }

  /** The shadow of still things on flat ground is their shape, laid down along the light. */
  shadow(things: Object3D[], light: Vector3) {
    const size = 2048,
      a = this.target(size, size, false, 4),
      b = this.target(size, size),
      s = new Scene(),
      m = new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        side: 2,
        uniforms: { l: { value: light } },
        vertexShader: `uniform vec3 l;void main(){vec4 w=modelMatrix*vec4(position,1.);vec2 g=w.xz-l.xz*max(w.y,0.)/l.y;gl_Position=vec4(g.x/${PATCH.x.toFixed(1)},(g.y-(${PATCH.z0.toFixed(1)}))/${(PATCH.z / 2).toFixed(1)}-1.,0.,1.);}`,
        fragmentShader: 'void main(){gl_FragColor=vec4(1.);}',
      });
    for (const o of things) {
      o.updateWorldMatrix(true, false);
      const c = new Mesh((o as Mesh).geometry, m);
      c.matrixAutoUpdate = false;
      c.matrix.copy(o.matrixWorld);
      c.frustumCulled = false;
      s.add(c);
    }
    this.draw(a, s);
    m.dispose();
    const blur = (from: WebGLRenderTarget, to: WebGLRenderTarget, x: number, y: number) =>
      this.paint(
        to,
        'varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){float s=0.,w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);s+=texture2D(t,u+d*float(i)).r*k;w+=k;}gl_FragColor=vec4(s/w);}',
        { t: { value: from.texture }, d: { value: { x: x / size, y: y / size } } },
      );
    const c = this.target(size, size);
    blur(a, b, 1.1, 0);
    blur(b, c, 0, 0.9);
    return c;
  }
  /** Lets go of everything but what is still in use. */
  done(keep: WebGLRenderTarget[]) {
    for (const t of this.made) if (!keep.includes(t)) t.dispose();
    this.quad.geometry.dispose();
  }
}
export { RepeatWrapping };
