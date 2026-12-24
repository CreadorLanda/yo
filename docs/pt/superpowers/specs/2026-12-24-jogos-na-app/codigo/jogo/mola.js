// Motor de movimento: molas analíticas, interrompíveis, que guardam a velocidade do dedo. Só transform e opacidade.
// Em React Native o par é withSpring({ stiffness, dampingRatio, velocity }) do Reanimated, com os mesmos números.
export const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
const vivos = new Set(), fila = []; let corre = false, antes = 0, agora = 0; export const medidas = { quadros: 0, lentos: 0, pior: 0 }, tempo = { escala: 1 }; // escala só serve para os testes andarem depressa
function liga() { if (!corre) { corre = true; antes = 0; requestAnimationFrame(ciclo); } }
function ciclo(t) {
  const d = antes ? t - antes : 16.7; antes = t; if (antes && d < 500) { medidas.quadros++; if (d > 25) medidas.lentos++; medidas.pior = Math.max(medidas.pior, d); } const dt = Math.min(d, 50) * tempo.escala; agora += dt;
  for (let i = 0; i < fila.length; i++) if (fila[i].t <= agora) { const f = fila.splice(i--, 1)[0].f; f(); }
  for (const n of [...vivos]) if (!n.passo(dt / 1000)) vivos.delete(n);
  if (vivos.size || fila.length) requestAnimationFrame(ciclo); else corre = false;
}
// Espera dentro do relógio da animação. ritmo: pausa que faz parte do jogo (mantém-se com movimento reduzido).
export function depois(ms, f, ritmo = false) { const o = { t: agora + (reduz && !ritmo ? 0 : ms), f }; fila.push(o); liga(); return () => { const i = fila.indexOf(o); if (i >= 0) fila.splice(i, 1); }; }
export function anima(passo) { const o = { passo }; vivos.add(o); liga(); return () => vivos.delete(o); } // passo(segundos) devolve false quando acaba
export const espera = (ms, ritmo) => new Promise((r) => depois(ms, r, ritmo));
export class Mola {
  constructor(v = 0, k = 300, z = .86, eps = .02) { this.v = this.a = v; this.s = 0; this.k = k; this.z = z; this.eps = eps; }
  passo(t) {
    const w = Math.sqrt(this.k), z = this.z, x = this.v - this.a, s = this.s; if (Math.abs(x) < this.eps && Math.abs(s) < this.eps * 12) { this.v = this.a; this.s = 0; return false; }
    if (z < .999) { const d = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * t), c = Math.cos(d * t), q = Math.sin(d * t), b = (s + z * w * x) / d; this.v = this.a + e * (x * c + b * q); this.s = e * (-z * w * (x * c + b * q) + d * (b * c - x * q)); }
    else { const b = s + w * x, e = Math.exp(-w * t); this.v = this.a + (x + b * t) * e; this.s = (b - w * (x + b * t)) * e; } return true;
  }
}
const EPS = { x: .05, y: .05, r: .05, e: .0008, g: .002, o: .004 }, BASE = { x: 0, y: 0, r: 0, e: 1, g: 1, o: 1 };
export class Grupo { // conjunto de molas com uma função que pinta
  constructor(v, pinta, eps = {}) { this.m = {}; for (const k in v) this.m[k] = new Mola(v[k], 300, .86, eps[k] ?? EPS[k] ?? .05); this.f = pinta; this.fim = null; this.pinta(); }
  get(k) { return this.m[k].v; } alvo(k) { return this.m[k].a; }
  pinta() { this.f(this); }
  vai(p, o = {}) {
    if (o.atraso && !reduz) { this.cancela?.(); const { atraso, ...r } = o; this.cancela = depois(atraso, () => { this.cancela = null; this.vai(p, r); }); return this; }
    for (const k in p) { const m = this.m[k]; m.a = p[k]; if (o.k) m.k = o.k; if (o.z) m.z = o.z; if (o.v && k in o.v) m.s = o.v[k]; if (reduz) { m.v = m.a; m.s = 0; } } if (o.fim) this.fim = o.fim; vivos.add(this); liga(); if (reduz) this.pinta(); return this;
  }
  ja(p) { this.cancela?.(); this.cancela = null; for (const k in p) { const m = this.m[k]; m.v = m.a = p[k]; m.s = 0; } this.pinta(); return this; }
  passo(dt) { let vivo = false; for (const k in this.m) if (this.m[k].passo(dt)) vivo = true; this.pinta(); if (!vivo && this.fim) { const f = this.fim; this.fim = null; f(this); } return vivo; }
  para() { this.cancela?.(); vivos.delete(this); }
}
export class No extends Grupo { // elemento com posição, rotação, escala, face (0 verso, 1 frente) e opacidade
  constructor(el, p = {}) { super({ ...BASE, ...p }, (n) => { const m = n.m, g = m.g.v, c = Math.cos((1 - g) * Math.PI), vira = g > .001 && g < .999; el.style.transform = `translate3d(${m.x.v.toFixed(2)}px,${m.y.v.toFixed(2)}px,0) rotate(${m.r.v.toFixed(2)}deg) scale(${(m.e.v * (vira ? Math.max(.02, Math.abs(c)) : 1)).toFixed(4)},${(m.e.v * (vira ? 1 + (1 - Math.abs(c)) * .05 : 1)).toFixed(4)})${vira ? ` skewY(${((1 - Math.abs(c)) * -7).toFixed(2)}deg)` : ""}`; if (n.face !== (g > .5)) { n.face = g > .5; el.classList.toggle("costas", !n.face); } const o = m.o.v; if (n.op !== o) { n.op = o; el.style.opacity = o >= .999 ? "" : Math.max(0, o).toFixed(3); } }); this.el = el; }
  tira() { this.para(); this.el.remove(); }
}
export const lim = (v, a, b) => Math.min(b, Math.max(a, v)), mistura = (a, b, t) => a + (b - a) * t, suave = (t) => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); };
export function vibra(p = 8) { if (!reduz) try { navigator.vibrate?.(p); } catch {} }
// Gesto: segue o dedo e devolve a velocidade no fim (px/s, média dos últimos 80 ms).
export function arrasta(el, { inicio, move, fim, toque, limiar = 6, semClique }) {
  // O que abre debaixo do dedo não pode receber o clique que o navegador inventa a seguir ao toque
  if (semClique) el.addEventListener("touchend", (e) => e.cancelable && e.preventDefault(), { passive: false });
  el.addEventListener("pointerdown", (ev) => {
    if (ev.button > 0) return; const g = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, dx: 0, dy: 0, mexeu: false, l: [[ev.timeStamp, ev.clientX, ev.clientY]], ev, t0: ev.timeStamp }; if (inicio?.(g) === false) return;
    const m = (e) => { if (e.pointerId !== g.id) return; g.x = e.clientX; g.y = e.clientY; g.dx = g.x - g.x0; g.dy = g.y - g.y0; g.l.push([e.timeStamp, g.x, g.y]); while (g.l.length > 2 && e.timeStamp - g.l[0][0] > 80) g.l.shift(); if (!g.mexeu && Math.hypot(g.dx, g.dy) > limiar) { g.mexeu = true; try { el.setPointerCapture(g.id); } catch {} } if (g.mexeu) { e.preventDefault(); move?.(g, e); } };
    const f = (e) => { if (e.pointerId !== g.id) return; if (e.type === "pointerup" && (e.clientX !== g.x || e.clientY !== g.y)) m(e); /* o último pedaço do gesto pode só vir ao largar */ removeEventListener("pointermove", m); removeEventListener("pointerup", f); removeEventListener("pointercancel", f); const a = g.l[0], b = g.l.at(-1), dt = Math.max(8, b[0] - a[0]), parado = e.timeStamp - b[0] > 90; g.vx = parado ? 0 : (b[1] - a[1]) / dt * 1000; g.vy = parado ? 0 : (b[2] - a[2]) / dt * 1000; g.cancelado = e.type === "pointercancel"; if (g.mexeu) { fim?.(g); el.__arrastou = e.timeStamp; } else if (!g.cancelado) toque?.(g, e); else fim?.(g); };
    addEventListener("pointermove", m, { passive: false }); addEventListener("pointerup", f); addEventListener("pointercancel", f);
  });
}
