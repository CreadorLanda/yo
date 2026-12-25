// The kite: paper on two canes, lit from behind by the sky, with the line of
// diamonds of the house along its lower edge.
import { labToRgb, type Lab } from '../../sdk/color';
import { program, type GL } from './gl';

/** Its size in world units: half across, above the cross and below it. */
export const KITE = { w: 45, up: 44, down: 78 };

const VS = `attribute vec2 p;attribute vec2 k;attribute vec3 n;uniform vec2 R;varying vec2 K;varying vec3 N;void main(){K=k;N=n;gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0.,1.);}`;
const FS = `precision highp float;varying vec2 K;varying vec3 N;uniform vec3 paper,accent,deep,ink;uniform vec3 S;uniform float px,alpha,ghost,lamp;uniform vec3 size;
void main(){vec3 n=normalize(N);float right=step(0.,K.x);vec3 base=mix(paper,accent,right);vec3 low=mix(paper*vec3(.86,.83,.93),deep,right);
float down=step(K.y,0.);base=mix(base,low,down*.72);
float front=dot(n,normalize(vec3(-.45,.55,.75)));float back=max(0.,dot(-n,S));
vec3 c=base*(.80+.27*front);
c+=mix(vec3(1.,.96,.86),accent,.45+.4*right)*pow(back,2.)*.38;
c=mix(c,base*1.06+vec3(.10,.07,.02),lamp*(.55+.35*exp(-dot(K,K)/1500.)));
float ex=size.x,eu=size.y,ed=size.z;
float edge=K.y>0.?(eu*ex-ex*K.y-eu*abs(K.x))/length(vec2(ex,eu)):(ed*ex+ex*K.y-ed*abs(K.x))/length(vec2(ex,ed));
float q=px;
// The canes show through the paper.
float cane=max(clamp((1.15-abs(K.x))*q+.5,0.,1.),clamp((1.0-abs(K.y))*q+.5,0.,1.));c=mix(c,c*.60+ink*.16,cane*.72);
// The hem.
c=mix(c,c*.90,clamp((1.7-edge)*q+.5,0.,1.)*.8);
// Stepped diamonds along the two lower edges.
if(K.y<-3.){float L=length(vec2(ex,ed));float along=(abs(K.x)*ex+(K.y+ed)*ed)/L;float P=8.2;float u=(fract(along/P)-.5)*P;float w=edge-6.2;float st=1.1;vec2 a=abs(vec2(u,w));a=(floor(a/st)+.5)*st;float d=3.55-(a.x+a.y);float in0=clamp(d*q+.5,0.,1.)*smoothstep(5.,9.,along)*smoothstep(3.,8.,L-along-5.);
c=mix(c,mix(ink*1.15,ink,right),in0*.92);}
vec3 g=vec3(1.);float rim=clamp((1.5-edge)*q+.5,0.,1.);float a=mix(1.,.16+.62*rim+.24*cane,ghost);c=mix(c,g,ghost);gl_FragColor=vec4(c*a*alpha,a*alpha);}`;

const COLS = 12,
  ROWS = 14;

export type Pose = {
  x: number;
  y: number;
  scale: number;
  /** Lean, and the two turns that make it a thing in space. */
  roll: number;
  yaw: number;
  pitch: number;
  flutter: number;
  t: number;
  alpha: number;
  ghost: number;
  /** 0 by day; 1 when the paper shines like a lantern. */
  lamp: number;
  /** Where the light comes from, on the screen. */
  sun: { x: number; y: number };
};

export class Kite {
  private prog;
  private buf: WebGLBuffer;
  private data = new Float32Array(COLS * ROWS * 6 * 7);
  constructor(private gl: GL) {
    this.prog = program(gl, VS, FS);
    this.buf = gl.createBuffer()!;
  }

  /** Where a point of the kite falls on the screen. */
  place(o: Pose, kx: number, ky: number): [number, number, number] {
    const u = Math.abs(kx) / KITE.w;
    // Each half swells like a sail and the cross cane bows back.
    const along = ky > 0 ? 1 - ky / KITE.up : 1 + ky / KITE.down;
    let z = -10 * u * u - 13 * Math.sin(Math.min(1, u / Math.max(0.05, along)) * Math.PI) * along * 0.62;
    z += o.flutter * (0.25 + u) * 5 * Math.sin(ky * 0.09 - o.t * 21 + u * 2);
    const cy = Math.cos(o.yaw),
      sy = Math.sin(o.yaw),
      cp = Math.cos(o.pitch),
      sp = Math.sin(o.pitch),
      cr = Math.cos(o.roll),
      sr = Math.sin(o.roll);
    const x1 = kx * cy + z * sy,
      z1 = -kx * sy + z * cy;
    const y2 = ky * cp - z1 * sp,
      z2 = ky * sp + z1 * cp;
    const f = 420 / (420 - z2);
    const x3 = (x1 * cr - y2 * sr) * f,
      y3 = (x1 * sr + y2 * cr) * f;
    return [o.x + x3 * o.scale, o.y - y3 * o.scale, z2];
  }

  draw(R: [number, number], o: Pose, c: { paper: Lab; accent: Lab; deep: Lab; ink: Lab }) {
    const { gl, prog, data } = this;
    const at: { p: [number, number, number]; k: [number, number]; n: [number, number, number] }[] = [];
    const row = (j: number) => {
      const s = j / ROWS;
      return s < 0.36 ? KITE.up * (1 - s / 0.36) : -KITE.down * ((s - 0.36) / 0.64);
    };
    for (let j = 0; j <= ROWS; j++) {
      const ky = row(j),
        half = KITE.w * (ky > 0 ? 1 - ky / KITE.up : 1 + ky / KITE.down);
      for (let i = 0; i <= COLS; i++) {
        const kx = half * ((i / COLS) * 2 - 1);
        const p = this.place(o, kx, ky);
        const h = 1.5,
          a = this.place(o, kx + h, ky),
          b = this.place(o, kx, ky - h);
        const ax = (a[0] - p[0]) / o.scale,
          ay = -(a[1] - p[1]) / o.scale,
          az = a[2] - p[2];
        const bx = (b[0] - p[0]) / o.scale,
          by = -(b[1] - p[1]) / o.scale,
          bz = b[2] - p[2];
        let nx = by * az - bz * ay,
          ny = bz * ax - bx * az,
          nz = bx * ay - by * ax;
        if (nz < 0) {
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }
        const l = Math.hypot(nx, ny, nz) || 1;
        at.push({ p, k: [kx, ky], n: [nx / l, ny / l, nz / l] });
      }
    }
    let n = 0;
    const put = (v: (typeof at)[number]) => {
      data.set([v.p[0], v.p[1], v.k[0], v.k[1], v.n[0], v.n[1], v.n[2]], n);
      n += 7;
    };
    for (let j = 0; j < ROWS; j++)
      for (let i = 0; i < COLS; i++) {
        const a = j * (COLS + 1) + i,
          b = a + 1,
          d = a + COLS + 1,
          e = d + 1;
        put(at[a]);
        put(at[b]);
        put(at[d]);
        put(at[b]);
        put(at[e]);
        put(at[d]);
      }
    gl.useProgram(prog.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    for (const [name, size, off] of [
      ['p', 2, 0],
      ['k', 2, 2],
      ['n', 3, 4],
    ] as const) {
      gl.enableVertexAttribArray(prog.a[name]);
      gl.vertexAttribPointer(prog.a[name], size, gl.FLOAT, false, 28, off * 4);
    }
    gl.uniform2f(prog.u.R, R[0], R[1]);
    gl.uniform3fv(prog.u.paper, labToRgb(c.paper));
    gl.uniform3fv(prog.u.accent, labToRgb(c.accent));
    gl.uniform3fv(prog.u.deep, labToRgb(c.deep));
    gl.uniform3fv(prog.u.ink, labToRgb(c.ink));
    const sx = o.sun.x - o.x,
      sy = -(o.sun.y - o.y),
      sl = Math.hypot(sx, sy, 260);
    gl.uniform3f(prog.u.S, sx / sl, sy / sl, -260 / sl);
    gl.uniform3f(prog.u.size, KITE.w, KITE.up, KITE.down);
    gl.uniform1f(prog.u.px, o.scale);
    gl.uniform1f(prog.u.alpha, o.alpha);
    gl.uniform1f(prog.u.ghost, o.ghost);
    gl.uniform1f(prog.u.lamp, o.lamp);
    gl.drawArrays(gl.TRIANGLES, 0, n / 7);
  }
}
