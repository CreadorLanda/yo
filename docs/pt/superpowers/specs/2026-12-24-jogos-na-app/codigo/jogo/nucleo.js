import { W as CW, H as CH } from "./cartas.js";
export const $ = (s, r = document) => r.querySelector(s), html = (h) => { const t = document.createElement("template"); t.innerHTML = h.trim(); return t.content.firstElementChild; };
export const raiz = document.documentElement, el = $("#tel"), PROP = CH / CW;
const sonda = html(`<div style="position:absolute;visibility:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)"></div>`); el.append(sonda);
export const tel = {
  el, W: 0, H: 0, TOPO: 72, st: 0, sb: 0, inv: false, curto: false, botao: null, canto() { if (this.inv) return { ax: this.botao ? this.rect(this.botao).cx : this.W / 2, ay: -46, m: 1.1, t: 0 }; if (this.curto) return { ax: this.W - 38, ay: this.TOPO + 36, m: 1.15, t: this.TOPO }; return { ax: this.W - 63, ay: this.TOPO + 66, m: 1.1, t: this.TOPO }; },
  mede() { this.W = el.clientWidth; this.H = el.clientHeight; const s = getComputedStyle(sonda); this.st = parseFloat(s.paddingTop) || 0; this.sb = parseFloat(s.paddingBottom) || 0; this.TOPO = (this.H < 700 ? 62 : 72) + this.st; el.style.setProperty("--topo", this.TOPO); el.style.setProperty("--st", this.st + "px"); el.style.setProperty("--sb", this.sb + "px"); },
  // coordenadas do dedo dentro do telefone
  local(g) { const b = el.getBoundingClientRect(); return [g.x - b.left, g.y - b.top]; }, rect(e) { const b = el.getBoundingClientRect(), r = e.getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height, cx: r.left - b.left + r.width / 2, cy: r.top - b.top + r.height / 2 }; },
};
tel.mede();
export const diz = (t) => { const v = $("#voz"); v.textContent = ""; requestAnimationFrame(() => (v.textContent = t)); };
export function carta(svg, w, tag = "div") { const h = w * PROP; return html(`<${tag} class="carta" ${tag === "button" ? 'type="button"' : ""} style="width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;margin:${(-h / 2).toFixed(1)}px 0 0 ${(-w / 2).toFixed(1)}px">${svg || ""}</${tag}>`); }
// Clique que não dispara depois de um arrasto
export function clica(e, f) { e.addEventListener("click", (ev) => { if (ev.timeStamp - (e.__arrastou || -1e9) > 80) f(ev); }); return e; }
// O zero da Ojuju parece uma ranhura: desenhei outro, com a mesma massa
const ZERO = `<svg class="zero" viewBox="0 0 34 40" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M17 0C28.500 0 34 7.500 34 20S28.500 40 17 40 0 32.500 0 20 5.500 0 17 0Zm0 10.500c-3.400 0-4.600 3.600-4.600 9.500s1.200 9.500 4.600 9.500 4.600-3.600 4.600-9.500-1.200-9.500-4.600-9.500Z"/></svg>`;
export const algarismos = (t) => [...String(t)].map((c) => (c === ":" ? "<s>:</s>" : `<i>${c === "0" ? ZERO : c}</i>`)).join("");
export const app = { mesa: null, chamada: null, tema: raiz.dataset.tema };
// O foco só se move sozinho para quem usa teclado
addEventListener("keydown", () => (app.teclado = true), true); addEventListener("pointerdown", () => (app.teclado = false), true);
export const foca = (e) => { if (app.teclado) requestAnimationFrame(() => e?.focus({ preventScroll: true })); };
