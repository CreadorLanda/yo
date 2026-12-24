// 4 em linha, com as regras do servidor (play/engine/connect4.go): 7 colunas, 6 linhas, 42 casas a partir do canto de cima à esquerda.
// Regra da casa: puxar. Em vez de deixar cair, tiras um botão teu da fila de baixo e a coluna desce. Assim nunca há empate por tabuleiro cheio.
export const COL = 7, LIN = 6;
export const CASA = { puxa: false }, MELHOR_DE = 3;
export const novo = (casa = {}) => ({ casa: { ...CASA, ...casa }, b: Array(42).fill("."), vez: 0, ult: -1, linha: null, fim: null, n: 0 });
export function cai(b, c) { for (let l = LIN - 1; l >= 0; l--) if (b[l * COL + c] === ".") return l * COL + c; return -1; }
export function linha(b, i) {
  const m = b[i], l0 = Math.floor(i / COL), c0 = i % COL;
  for (const [dl, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { const r = [i]; for (const s of [1, -1]) for (let l = l0 + dl * s, c = c0 + dc * s; l >= 0 && l < LIN && c >= 0 && c < COL && b[l * COL + c] === m; l += dl * s, c += dc * s) s > 0 ? r.push(l * COL + c) : r.unshift(l * COL + c); if (r.length >= 4) return r; } return null;
}
export const lances = (b) => [3, 2, 4, 1, 5, 0, 6].filter((c) => b[c] === ".");
export function joga(e, c) {
  if (e.fim) throw new Error("o jogo acabou"); const i = c >= 0 && c < COL ? cai(e.b, c) : -1; if (i < 0) throw new Error("coluna cheia"); const b = [...e.b], s = e.vez; b[i] = String(s); const l = linha(b, i);
  return { ...e, b, vez: 1 - s, ult: i, linha: l, fim: l ? { quem: s, porque: "quatro" } : b.includes(".") || puxaveis({ ...e, b, vez: 1 - s }).length ? limite(e) : { quem: null, porque: "cheio" }, n: e.n + 1 };
}
const limite = (e) => (e.n + 1 >= 120 ? { quem: null, porque: "ninguém fecha" } : null);
export const puxaveis = (e) => (e.casa.puxa && !e.fim ? [0, 1, 2, 3, 4, 5, 6].filter((c) => e.b[35 + c] === String(e.vez)) : []);
export function puxa(e, c) { // se a descida fechar quatro para os dois, ganha quem puxou
  if (!puxaveis(e).includes(c)) throw new Error("só puxas um botão teu, da fila de baixo"); const b = [...e.b], s = e.vez; for (let l = LIN - 1; l > 0; l--) b[l * COL + c] = b[(l - 1) * COL + c]; b[c] = ".";
  let meu = null, dele = null; for (let l = 0; l < LIN; l++) { const i = l * COL + c; if (b[i] === ".") continue; const q = linha(b, i); if (q) b[i] === String(s) ? (meu = q) : (dele = q); } const l = meu || dele;
  return { ...e, b, vez: 1 - s, ult: -1, puxou: c, linha: l, fim: l ? { quem: meu ? s : 1 - s, porque: "quatro" } : limite(e), n: e.n + 1 };
}
const JANELAS = []; for (let l = 0; l < LIN; l++) for (let c = 0; c < COL; c++) for (const [dl, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { const j = [0, 1, 2, 3].map((k) => [l + dl * k, c + dc * k]); if (j.every(([a, b]) => a >= 0 && a < LIN && b >= 0 && b < COL)) JANELAS.push(j.map(([a, b]) => a * COL + b)); }
const PESO = [0, 1, 6, 30]; const vale = (b, s) => { let v = 0; const eu = String(s); for (const j of JANELAS) { let m = 0, d = 0; for (const i of j) if (b[i] === eu) m++; else if (b[i] !== ".") d++; if (!d) v += PESO[m] || 0; else if (!m) v -= PESO[d] || 0; } return v; };
function procura(b, s, n, al, be) { const l = lances(b); if (!l.length) return 0; if (!n) return vale(b, s); for (const c of l) { const i = cai(b, c); b[i] = String(s); const v = linha(b, i) ? 5000 + n : -procura(b, 1 - s, n - 1, -be, -al); b[i] = "."; if (v >= be) return v; if (v > al) al = v; } return al; }
export function pensa(e, { r = Math.random, fundo = 5, folga = 3 } = {}) { const b = [...e.b], s = e.vez, l = lances(b); if (l.length < 2) return l[0] ?? -1; const n = l.map((c) => { const i = cai(b, c); b[i] = String(s); const v = linha(b, i) ? 9999 : -procura(b, 1 - s, fundo, -1e5, 1e5); b[i] = "."; return { c, v }; }), x = Math.max(...n.map((q) => q.v)), m = n.filter((q) => q.v >= x - folga); return m[Math.floor(r() * m.length)].c; }
