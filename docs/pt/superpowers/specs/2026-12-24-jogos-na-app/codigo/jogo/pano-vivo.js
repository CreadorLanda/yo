// O pano que se puxa. A borda de baixo é um V com o bico no dedo: y = ay − m·|x − ax|. Em repouso é o canto pendurado sob o cabeçalho.
import { Grupo, lim, mistura, suave } from "./mola.js";
export function borda(W, t, ax, ay, m, Y = (y) => y) {
  const ponta = (x0) => { const y = ay - m * Math.abs(x0 - ax); if (y >= t) return [x0, y]; const d = (ay - t) / m; return [x0 < ax ? Math.max(0, ax - d) : Math.min(W, ax + d), t]; };
  const a = ponta(0), b = ponta(W), r = lim(Math.abs(ay - t) * .16, 5, 26), e = [ax - r, ay - m * r], d = [ax + r, ay - m * r], ondula = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - l * .07 * Math.sign(m || 1)]; }, c1 = ondula(a, e), c2 = ondula(d, b), f = (p) => p[0].toFixed(1) + " " + Y(p[1]).toFixed(1);
  const baixo = `Q${f(c1)} ${f(e)} Q${f([ax, ay + m * r * .3])} ${f(d)} Q${f(c2)} ${f(b)}`;
  return { linha: `M${f(a)} ${baixo}`, area: `M${f([a[0], t])} L${f(a)} ${baixo} L${f([b[0], t])} Z` };
}
export class PanoVivo {
  constructor({ el, conteudo, svg, tel, cor, base = 0, aoMexer }) {
    Object.assign(this, { el, conteudo, svg, tel, base, aoMexer }); this.aberto = false;
    svg.innerHTML = `<path class="sombra"/><path class="franja"/>`; this.sombra = svg.children[0]; this.franja = svg.children[1];
    this.tira = document.createElementNS("http://www.w3.org/2000/svg", "svg"); this.tira.setAttribute("class", "tira"); this.tira.innerHTML = `<path class="b1"/><path class="b2"/><path class="b3"/>`; el.append(this.tira); this.cor(cor);
    const d = tel.canto(); this.g = new Grupo({ ax: d.ax, ay: d.ay, m: d.m, t: d.t }, () => this.pinta(), { ax: .2, ay: .2, m: .002, t: .2 }); this.pinta();
  }
  // inv: o pano nasce em baixo e sobe
  get inv() { return this.tel.inv; } y(v) { return this.inv ? this.tel.H - v : v; }
  cor(c) { this.el.style.setProperty("--pano", c); this.svg.style.setProperty("--pano", c); }
  // 0 no canto, 1 a cobrir tudo
  get p() { const c = this.tel.canto(); return lim((this.g.get("ay") - c.ay) / (this.tel.H - c.ay), 0, 1); }
  pinta() {
    const g = this.g; if (!g) return; const W = this.tel.W, H = this.tel.H, ax = g.get("ax"), ay = g.get("ay"), m = g.get("m"), t = g.get("t"), inv = this.inv, base = inv ? 0 : this.base, cheio = this.aberto && ay - Math.max(0, m) * Math.max(ax, W - ax) >= H;
    if (cheio && t <= base + .5) { this.el.style.clipPath = base ? `inset(${base}px 0 0 0)` : "none"; this.svg.style.display = this.tira.style.display = "none"; }
    else { const b = borda(W, t, ax, ay, m, inv ? (y) => H - y : undefined); this.el.style.clipPath = `path("${b.area}")`; this.svg.style.display = this.tira.style.display = inv && ay < 2 ? "none" : ""; this.svg.style.clipPath = inv ? "" : `inset(${Math.max(0, t).toFixed(1)}px 0 -40px 0)`; this.sombra.style.opacity = (.17 * lim(this.p * 7, 0, 1)).toFixed(3); this.sombra.setAttribute("d", b.area); this.franja.setAttribute("d", b.linha); for (const p of this.tira.children) p.setAttribute("d", b.linha); }
    if (this.conteudo) this.conteudo.style.transform = `translate3d(0,${(inv ? Math.max(0, H - ay) : Math.min(0, ay - H)).toFixed(1)}px,0)`; this.aoMexer?.(this.p, ax, ay, cheio && t <= base + .5);
  }
  puxa(x, y) { const c = this.tel.canto(), p = suave((y - c.ay) / 320); this.g.ja({ ax: lim(x, 0, this.tel.W), ay: Math.max(c.ay - 12, y) }); this.g.vai({ m: this.aberto ? -.22 : mistura(c.m, .34, p) }, { k: 260, z: 1 }); }
  abre(v = 0) { this.aberto = true; const { W, H } = this.tel; this.g.vai({ ax: W / 2, ay: H + 90, m: .3, t: this.inv ? 0 : this.base }, { k: 150, z: .94, v: { ay: lim(v, -400, 4200) } }); this.el.inert = false; }
  fecha(v = 0) { this.aberto = false; const c = this.tel.canto(); this.g.vai({ ax: c.ax, ay: c.ay, m: c.m, t: c.t }, { k: 190, z: .86, v: { ay: lim(v, -4200, 400) } }); this.el.inert = true; }
  repinta() { if (!this.aberto) { const c = this.tel.canto(); this.g.ja({ ax: c.ax, ay: c.ay, m: c.m, t: c.t }); } else this.g.ja({ ax: this.tel.W / 2, ay: this.tel.H + 90 }); }
}
