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
  WebGLRenderTarget,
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

  /** Lets go of everything but what is still in use. */
  done(keep: WebGLRenderTarget[]) {
    for (const t of this.made) if (!keep.includes(t)) t.dispose();
    this.quad.geometry.dispose();
  }
}
export { RepeatWrapping };
