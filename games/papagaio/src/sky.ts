// The sky, the clouds and the pictures laid over it.
import { labToRgb, type Lab } from '../../sdk/color';
import { program, type GL } from './gl';
import type { Sky } from './look';

const QUAD = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const HASH = `float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`;

const SKY = `precision highp float;varying vec2 v;uniform vec2 R;uniform vec3 s0,s1,s2,s3,discC,a0,a1;uniform vec4 disc;uniform float stars,aur,t,rise,px,halo,fog,maria;uniform vec3 fogC,rim;
${HASH}
vec3 rgb(vec3 c){float l=c.x+.3963377774*c.y+.2158037573*c.z,m=c.x-.1055613458*c.y-.0638541728*c.z,s=c.x-.0894841775*c.y-1.291485548*c.z;l=l*l*l;m=m*m*m;s=s*s*s;
vec3 o=max(vec3(0.),vec3(4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s));
return mix(o*12.92,1.055*pow(o,vec3(1./2.4))-.055,step(.0031308,o));}
float star(vec2 q,float cell,float keep){vec2 g=floor(q/cell),f=fract(q/cell)-.5;float h=hash(g);if(h>keep)return 0.;vec2 o=(vec2(hash(g+7.3),hash(g+2.9))-.5)*.7;float d=length(f-o)*cell/px;float b=.35+.65*hash(g+5.1);float w=.75+.25*sin(t*(1.+2.*h/keep)+h*90.);return b*w*exp(-d*d*(1.6-.9*b));}
void main(){float y=v.y;vec3 c=mix(mix(s0,s1,smoothstep(0.,.44,y)),mix(s2,s3,smoothstep(.46,1.,y)),smoothstep(.16,.82,y));vec3 o=rgb(c);
vec2 q=vec2(v.x*R.x,(1.-v.y)*R.y);float d=length(q-disc.xy);
if(aur>.002){float x=v.x*1.35+.2;for(int k=0;k<2;k++){float f=float(k);float fold=sin(x*2.4+t*.11+f*2.3)+.45*sin(x*5.3-t*.17+f*1.7);float yc=.585+.17*f+.062*fold;float e=y-yc;
float lit=smoothstep(-.02,.012,e);float up=lit*(exp(-max(e,0.)*(4.3-1.*f))+.55*exp(-max(e,0.)*26.));
float r=noise(vec2(x*20.+3.*fold+t*.12,f*9.+t*.05));r=.35+.65*r;r*=.72+.5*noise(vec2(x*71.+6.*fold,t*.5+f*5.));
o+=mix(rgb(a0),rgb(a1),smoothstep(.03,.30,e))*up*r*aur*(.42-.14*f)*(1.-.35*o);}}
if(stars>.002){float s=star(q+vec2(0.,rise*.10),34.*px,.30)*.85+star(q*1.03+vec2(311.,rise*.16),71.*px,.42)*1.25;o+=s*stars*vec3(.93,.92,1.)*smoothstep(-.1,.5,y);}
float h=max(d-disc.z,0.)/R.y;o+=discC*(exp(-h*5.5)*.30+exp(-h*22.)*.24)*halo*(1.-o*.74);
float m=clamp((disc.z-d)/px+.5,0.,1.)*disc.w;vec2 dq=(q-disc.xy)/disc.z;vec3 dc=mix(discC,mix(discC,rim,.34),smoothstep(-.2,1.15,dq.y));
if(maria>.01){vec2 dw=dq*mat2(.8,.6,-.6,.8)+.22*vec2(noise(dq*3.+9.),noise(dq*3.+2.));float mm=smoothstep(.42,.74,noise(dw*1.45+4.6)*.52+noise(dw*mat2(.6,.8,-.8,.6)*2.9+1.7)*.30+noise(dw*6.3+8.)*.18);dc=mix(dc,mix(dc,rim,.30),mm*maria);}
o=mix(o,dc,m);
if(fog>.004){vec2 fq=vec2(q.x,q.y+rise*.9)/R.x;fq+=.16*vec2(noise(fq*4.+t*.06),noise(fq*4.+31.-t*.05));fq*=mat2(.8,.6,-.6,.8);float g=noise(fq*2.7)*.5+noise(fq*mat2(.6,.8,-.8,.6)*5.6+7.)*.32+noise(fq*11.7+3.)*.18;o=mix(o,fogC,fog*smoothstep(.12,.86,g+fog*.42));}
float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));gl_FragColor=vec4(o+(n-.5)/255.,1.);}`;

// A cloud is a heap of balls whose edge the noise has frayed. Red is how much of
// it there is, green how much light falls on it; the colours come later.
const BALLS = 13;
const CLOUD = `precision highp float;varying vec2 v;uniform vec3 b[${BALLS}];uniform float s;
${HASH}
float fbm(vec2 p){float a=.5,r=0.;for(int i=0;i<4;i++){r+=a*noise(p);p=p*2.07+13.7;a*=.5;}return r;}
float ball(vec2 p,float k){float z=0.;for(int i=0;i<${BALLS};i++){vec2 d=(p-b[i].xy);float r=b[i].z;float h=max(r*r-dot(d,d),0.);float s=sqrt(h);float m=max(k-abs(s-z),0.)/k;z=max(z,s)+m*m*k*.25*step(.0001,h);}return z;}
vec2 fray(vec2 p,float f,float g){return (vec2(fbm(p*3.3+s),fbm(p*3.3+s+40.))-.47)*f+(vec2(fbm(p*9.+s),fbm(p*9.+s+9.))-.47)*g;}
vec3 lean(vec2 p,float f,float g,float k){float e=.014;float z=ball(p+fray(p,f,g),k);vec2 px=p+vec2(e,0.),py=p+vec2(0.,e);return normalize(vec3(z-ball(px+fray(px,f,g),k),z-ball(py+fray(py,f,g),k),e*1.9));}
void main(){vec2 p=vec2(v.x*2.-1.,v.y-.30);float z=ball(p+fray(p,.17,.055),.05);vec3 n=normalize(lean(p,.12,.0,.09)*1.25+lean(p,.17,.055,.05)*.55);
float l=clamp(dot(n,normalize(vec3(-.42,.80,.44)))*.60+.40,0.,1.);l=mix(l,1.,.18*smoothstep(.0,.34,p.y));l*=.50+.50*smoothstep(-.26,.20,p.y);
float a=smoothstep(.0,.15,z);a*=smoothstep(-.29,-.04,p.y+(fbm(p*vec2(5.,9.)+s)-.45)*.22);gl_FragColor=vec4(a,l,0.,1.);}`;

const STAMP_V = `attribute vec2 p;uniform vec4 at;uniform vec4 uv;uniform vec2 R;varying vec2 v;void main(){vec2 q=p*.5+.5;v=uv.xy+q*uv.zw;vec2 s=at.xy+vec2(q.x,1.-q.y)*at.zw;gl_Position=vec4(s.x/R.x*2.-1.,1.-s.y/R.y*2.,0.,1.);}`;
const STAMP_F = `precision mediump float;varying vec2 v;uniform sampler2D T;uniform float a,cloud;uniform vec3 lit,dim;
void main(){vec4 c=texture2D(T,v);if(cloud>.5)gl_FragColor=vec4(mix(dim,lit,c.g)*c.r*a,c.r*a);else gl_FragColor=c*a;}`;

export type Disc = { x: number; y: number; r: number; on: number; halo: number };

export class Heaven {
  private quad: WebGLBuffer;
  private sky;
  private stamp;
  readonly clouds: WebGLTexture;
  constructor(private gl: GL) {
    this.quad = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3, -1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    this.sky = program(gl, QUAD, SKY);
    this.stamp = program(gl, STAMP_V, STAMP_F);
    this.clouds = this.heap();
  }

  /** Four clouds, drawn once. */
  private heap() {
    const { gl } = this;
    const W = 1024,
      H = 512;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const c = program(gl, QUAD, CLOUD);
    gl.useProgram(c.p);
    gl.disable(gl.BLEND);
    this.bind(c.a.p, 0);
    const shapes = [
      [0.78, 0.2, 3],
      [0.62, 0.25, 11],
      [0.84, 0.15, 23],
      [0.5, 0.22, 37],
    ];
    shapes.forEach(([wide, tall, seed], k) => {
      const b = new Float32Array(BALLS * 3);
      for (let i = 0; i < BALLS; i++) {
        const u = (i / (BALLS - 1)) * 2 - 1,
          q = Math.sin(seed * 12.9 + i * 78.2) * 43758.5,
          j = q - Math.floor(q);
        const hill = Math.pow(1 - u * u * 0.92, 0.8);
        b[i * 3] = u * wide * 0.82 + (j - 0.5) * 0.12;
        b[i * 3 + 1] = -0.1 + hill * tall * (0.35 + 0.75 * j);
        b[i * 3 + 2] = 0.075 + hill * tall * (0.5 + 0.5 * j);
      }
      gl.viewport((k % 2) * 512, k < 2 ? 0 : 256, 512, 256);
      gl.uniform3fv(c.u.b, b);
      gl.uniform1f(c.u.s, seed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(f);
    gl.deleteProgram(c.p);
    return t;
  }

  private bind(attr: number, from: number) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 8, from * 8);
  }

  draw(o: {
    R: [number, number];
    sky: Sky;
    disc: Disc;
    discC: Lab;
    stars: number;
    aurora: number;
    tints: Lab[];
    t: number;
    rise: number;
    px: number;
    fog: number;
    fogC: Lab;
    moon: number;
  }) {
    const { gl, sky } = this;
    gl.disable(gl.BLEND);
    gl.useProgram(sky.p);
    this.bind(sky.a.p, 0);
    gl.uniform2f(sky.u.R, o.R[0], o.R[1]);
    o.sky.forEach((c, i) => gl.uniform3f(sky.u[`s${i}`], c[0], c[1], c[2]));
    gl.uniform4f(sky.u.disc, o.disc.x, o.disc.y, o.disc.r, o.disc.on);
    gl.uniform1f(sky.u.halo, o.disc.halo);
    gl.uniform3fv(sky.u.discC, labToRgb(o.discC));
    gl.uniform1f(sky.u.stars, o.stars);
    gl.uniform1f(sky.u.aur, o.aurora);
    gl.uniform3fv(sky.u.a0, o.tints[0]);
    gl.uniform3fv(sky.u.a1, o.tints[1]);
    gl.uniform1f(sky.u.t, o.t);
    gl.uniform1f(sky.u.rise, o.rise);
    gl.uniform1f(sky.u.px, o.px);
    gl.uniform1f(sky.u.fog, o.fog);
    gl.uniform3fv(sky.u.fogC, labToRgb(o.fogC));
    gl.uniform3fv(sky.u.rim, labToRgb(o.sky[1]));
    gl.uniform1f(sky.u.maria, o.moon);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** A picture, or a cloud given its two colours. */
  lay(
    R: [number, number],
    tex: WebGLTexture,
    x: number,
    y: number,
    w: number,
    h: number,
    alpha: number,
    cloud?: { n: number; lit: Lab; dim: Lab; flip?: boolean },
  ) {
    const { gl, stamp } = this;
    if (alpha <= 0.003 || y > R[1] || y + h < 0 || x > R[0] || x + w < 0) return;
    gl.useProgram(stamp.p);
    this.bind(stamp.a.p, 3);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform4f(stamp.u.at, x, y, w, h);
    if (cloud) {
      const u = (cloud.n % 2) * 0.5,
        v = cloud.n % 4 < 2 ? 0 : 0.5;
      gl.uniform4f(stamp.u.uv, cloud.flip ? u + 0.499 : u + 0.001, v + 0.002, cloud.flip ? -0.498 : 0.498, 0.496);
      gl.uniform3fv(stamp.u.lit, labToRgb(cloud.lit));
      gl.uniform3fv(stamp.u.dim, labToRgb(cloud.dim));
    } else gl.uniform4f(stamp.u.uv, 0, 1, 1, -1);
    gl.uniform1f(stamp.u.cloud, cloud ? 1 : 0);
    gl.uniform1f(stamp.u.a, alpha);
    gl.uniform2f(stamp.u.R, R[0], R[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}
