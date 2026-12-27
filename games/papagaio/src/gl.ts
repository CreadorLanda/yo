// The little of WebGL this game needs: programs, one buffer of triangles that is
// filled again each frame, and pictures drawn once at the start.
import type { Rgb } from '../../sdk/color';

export type GL = WebGLRenderingContext;

export function program(gl: GL, vs: string, fs: string) {
  const p = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  const u: Record<string, WebGLUniformLocation | null> = {};
  const a: Record<string, number> = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0;
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i)!.name.replace('[0]', '');
    u[name] = gl.getUniformLocation(p, name);
  }
  const m = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES) ?? 0;
  for (let i = 0; i < m; i++) {
    const name = gl.getActiveAttrib(p, i)!.name;
    a[name] = gl.getAttribLocation(p, name);
  }
  return { p, u, a };
}

const VS = `attribute vec2 p;attribute vec4 c;attribute vec2 e;uniform vec2 R;varying vec4 C;varying vec2 E;
void main(){C=c;E=e;gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0.,1.);}`;
// e.x runs from -1 to 1 across a line and e.y is half its width in pixels: the edge fades over one pixel.
const FS = `precision mediump float;varying vec4 C;varying vec2 E;
void main(){float a=E.y<0.?exp(-3.2*E.x*E.x):clamp((1.-abs(E.x))*E.y+.0,0.,1.);gl_FragColor=vec4(C.rgb*C.a*a,C.a*a);}`;

const STRIDE = 8;
export type Pt = { x: number; y: number; w: number; a: number };

/** Lines, ribbons and small shapes, all in one call. */
export class Ink {
  private prog;
  private buf: WebGLBuffer;
  private data = new Float32Array(STRIDE * 24000);
  private n = 0;
  constructor(private gl: GL) {
    this.prog = program(gl, VS, FS);
    this.buf = gl.createBuffer()!;
  }
  private put(x: number, y: number, c: Rgb, a: number, e: number, w: number) {
    const i = this.n * STRIDE;
    if (i + STRIDE > this.data.length) return;
    const d = this.data;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = c[0];
    d[i + 3] = c[1];
    d[i + 4] = c[2];
    d[i + 5] = a;
    d[i + 6] = e;
    d[i + 7] = w;
    this.n++;
  }
  tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: Rgb, a = 1) {
    this.put(ax, ay, c, a, 0, 9);
    this.put(bx, by, c, a, 0, 9);
    this.put(cx, cy, c, a, 0, 9);
  }
  quad(q: number[], c: Rgb, a = 1) {
    this.tri(q[0], q[1], q[2], q[3], q[4], q[5], c, a);
    this.tri(q[0], q[1], q[4], q[5], q[6], q[7], c, a);
  }
  /** A line through points, each with its own width. `soft` makes a glow of it. */
  line(pts: Pt[], c: Rgb, alpha = 1, soft = false) {
    let px = 0,
      py = 0,
      pw = 0,
      pa = 0,
      nx = 0,
      ny = 0,
      has = false;
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i],
        b = pts[Math.max(0, i - 1)],
        f = pts[Math.min(pts.length - 1, i + 1)];
      const dx = f.x - b.x,
        dy = f.y - b.y,
        l = Math.hypot(dx, dy) || 1;
      const mx = -dy / l,
        my = dx / l,
        w = Math.max(q.w, 0.01) + (soft ? 0 : 0.5);
      if (has) {
        const W = soft ? -1 : 0;
        const e0 = W || pw,
          e1 = W || w;
        const A = pa * alpha,
          B = q.a * alpha;
        this.put(px + nx * pw, py + ny * pw, c, A, 1, e0);
        this.put(px - nx * pw, py - ny * pw, c, A, -1, e0);
        this.put(q.x + mx * w, q.y + my * w, c, B, 1, e1);
        this.put(q.x + mx * w, q.y + my * w, c, B, 1, e1);
        this.put(px - nx * pw, py - ny * pw, c, A, -1, e0);
        this.put(q.x - mx * w, q.y - my * w, c, B, -1, e1);
      }
      px = q.x;
      py = q.y;
      pw = w;
      pa = q.a;
      nx = mx;
      ny = my;
      has = true;
    }
  }
  /** A round light, brightest in the middle. */
  glow(x: number, y: number, r: number, c: Rgb, a: number) {
    const k = 14;
    for (let i = 0; i < k; i++) {
      const t = (i / k) * Math.PI * 2,
        s = ((i + 1) / k) * Math.PI * 2;
      this.put(x, y, c, a, 0, -1);
      this.put(x + Math.cos(t) * r, y + Math.sin(t) * r, c, a * 0.02, 1, -1);
      this.put(x + Math.cos(s) * r, y + Math.sin(s) * r, c, a * 0.02, 1, -1);
    }
  }
  flush(R: [number, number]) {
    const { gl, prog } = this;
    if (!this.n) return;
    gl.useProgram(prog.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.n * STRIDE), gl.DYNAMIC_DRAW);
    for (const [name, size, at] of [
      ['p', 2, 0],
      ['c', 4, 2],
      ['e', 2, 6],
    ] as const) {
      gl.enableVertexAttribArray(prog.a[name]);
      gl.vertexAttribPointer(prog.a[name], size, gl.FLOAT, false, STRIDE * 4, at * 4);
    }
    gl.uniform2f(prog.u.R, R[0], R[1]);
    gl.drawArrays(gl.TRIANGLES, 0, this.n);
    this.n = 0;
  }
}

export function picture(gl: GL, src: TexImageSource | null, w = 0, h = 0) {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
