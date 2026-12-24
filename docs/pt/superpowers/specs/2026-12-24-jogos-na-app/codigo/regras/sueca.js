// Sueca: quatro pessoas, dois pares, 40 cartas, 120 pontos. Joga-se para a direita (0 baixo, 1 direita, 2 cima, 3 esquerda).
import { baralha } from "./sorte.js";
export const NAIPES = ["copas", "espadas", "ouros", "paus"], FORCA = ["2", "3", "4", "5", "6", "Q", "J", "K", "7", "A"], VALE = { A: 11, 7: 10, K: 4, J: 3, Q: 2 };
export const vale = (c) => VALE[c.r] || 0, forca = (c) => FORCA.indexOf(c.r), par = (i) => i % 2;
export function baralho() { let id = 0; return NAIPES.flatMap((n) => FORCA.map((r) => ({ id: id++, r, n }))); }
export function novo({ r = Math.random, deu = 0, bonus = 0 } = {}) {
  const b = baralha(baralho(), r), maos = [[], [], [], []], trunfo = b[0]; // a carta do fundo é do dador e marca o trunfo
  for (let k = 1; k <= 4; k++) { const q = (deu + k) % 4; maos[q] = b.splice(b.length - 10, 10); }
  return { maos, trunfo, naipe: trunfo.n, deu, bonus, vez: (deu + 1) % 4, vaza: [], abriu: null, pontos: [0, 0], vazas: [0, 0], feitas: 0, fim: false };
}
export function validas(e, i) { const m = e.maos[i], s = e.vaza.length ? e.vaza[0].carta.n : null, l = s ? m.filter((c) => c.n === s) : []; return l.length ? l : [...m]; }
export function vence(vaza, trunfo) { return vaza.reduce((a, b) => (b.carta.n === a.carta.n ? forca(b.carta) > forca(a.carta) : b.carta.n === trunfo) ? b : a); }
export function joga(e, i, id) {
  if (e.fim) throw new Error("a mão acabou"); if (i !== e.vez) throw new Error("não é a tua vez");
  const c = e.maos[i].find((x) => x.id === id); if (!c) throw new Error("não tens essa carta"); if (!validas(e, i).includes(c)) throw new Error("tens de assistir");
  e.maos[i].splice(e.maos[i].indexOf(c), 1); e.vaza.push({ quem: i, carta: c }); const a = [{ t: "joga", quem: i, carta: c }];
  if (e.vaza.length < 4) { e.vez = (i + 1) % 4; a.push({ t: "vez", quem: e.vez }); return a; }
  const g = vence(e.vaza, e.naipe).quem, p = e.vaza.reduce((s, v) => s + vale(v.carta), 0);
  e.pontos[par(g)] += p; e.vazas[par(g)]++; e.feitas++; a.push({ t: "vaza", quem: g, pontos: p, cartas: e.vaza }); e.vaza = []; e.vez = g;
  if (e.feitas === 10) { e.fim = true; a.push({ t: "fim", ...conta(e) }); } else a.push({ t: "vez", quem: g }); return a;
}
export function conta(e) { // 61 vale um jogo, 91 dois, todas as vazas quatro; 60 a 60 não vale e a mão seguinte vale mais um
  const [a, b] = e.pontos; if (a === b) return { par: null, jogos: 0, bonus: e.bonus + 1 }; const g = a > b ? 0 : 1;
  return { par: g, jogos: e.vazas[g] === 10 ? 4 : (Math.max(a, b) > 90 ? 2 : 1) + e.bonus, bonus: 0 };
}
// O resto está decidido: quem abre só tem cartas que o outro par já não consegue bater. Mostram-se e acaba a mão.
export function fechado(e) {
  if (e.fim || e.vaza.length || e.feitas >= 9) return null; const i = e.vez, contra = [...e.maos[(i + 1) % 4], ...e.maos[(i + 3) % 4]], cortam = contra.some((c) => c.n === e.naipe);
  return e.maos[i].every((c) => !contra.some((x) => x.n === c.n && forca(x) > forca(c)) && (c.n === e.naipe || !cortam)) ? i : null;
}
export function fecha(e) { const i = fechado(e); if (i === null) throw new Error("ainda há jogo"); const p = e.maos.flat().reduce((s, c) => s + vale(c), 0), n = 10 - e.feitas; e.pontos[par(i)] += p; e.vazas[par(i)] += n; e.feitas = 10; e.maos = [[], [], [], []]; e.fim = true; return [{ t: "fecho", quem: i, pontos: p, vazas: n }, { t: "fim", ...conta(e) }]; }
export const CASA = { ate: 4, vista: true }; // até quantos jogos vai a partida; pontos à vista ou contados de cabeça
export function pensa(e, i) {
  const l = validas(e, i), menor = (x) => x.reduce((a, b) => (vale(b) - vale(a) || forca(b) - forca(a)) < 0 ? b : a), maior = (x) => x.reduce((a, b) => (vale(b) > vale(a) ? b : a)), T = e.naipe;
  if (!e.vaza.length) { const s = l.filter((c) => c.n !== T), as = s.filter((c) => c.r === "A"); if (as.length) return as[0].id; const q = s.filter((c) => c.r !== "7"); return menor(q.length ? q : s.length ? s : l).id; }
  const g = vence(e.vaza, T), meu = par(g.quem) === par(i), ultimo = e.vaza.length === 3, pts = e.vaza.reduce((s, v) => s + vale(v.carta), 0), ganha = l.filter((c) => vence([...e.vaza, { quem: i, carta: c }], T).quem === i), seguro = ultimo || (g.carta.n === T && forca(g.carta) > 7) || (g.carta.r === "A" && g.carta.n === e.vaza[0].carta.n);
  if (meu && seguro) { const d = l.filter((c) => c.n !== T); return maior(d.length ? d : l).id; }
  if (!ganha.length || (meu && !ultimo && pts < 8)) return menor(l).id;
  const semT = ganha.filter((c) => c.n !== T); if (semT.length) return (ultimo ? maior(semT) : semT.reduce((a, b) => (forca(b) > forca(a) ? b : a))).id;
  if (pts >= 4 || ultimo && pts > 1) return ganha.reduce((a, b) => (forca(b) < forca(a) ? b : a)).id; return menor(l.filter((c) => c.n !== T).length ? l.filter((c) => c.n !== T) : l).id;
}
