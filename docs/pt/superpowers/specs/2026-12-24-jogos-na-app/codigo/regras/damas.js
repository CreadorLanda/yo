// Damas em 64 casas, com as regras do servidor (play/engine/checkers.go): a pedra anda para a frente e come para os dois lados, a dama voa,
// comer é obrigatório e tem de ser pelo caminho que come mais. Casas 0 a 63 a partir de a8. Lado 0 joga primeiro e sobe.
// A mais do que o servidor: empate por repetição, finais que já não se ganham (5 lances de cada um) e duas regras da casa.
// sopro: quem podia comer e não comeu perde a peça. tras: desligada, joga-se à portuguesa clássica, em que a pedra só come para a frente
// e, entre caminhos que comem o mesmo, ganha o que leva mais damas (o tabuleiro vira-se na mesa, aqui as casas são sempre as mesmas).
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], dentro = (l, c) => l >= 0 && l < 8 && c >= 0 && c < 8, CALMOS = 40, FINAL = 10;
export const escura = (i) => ((i >> 3) + (i & 7)) % 2 === 1, dama = (p) => p === "W" || p === "B", lado = (p) => (p === "w" || p === "W" ? 0 : p === "b" || p === "B" ? 1 : -1);
export const casa = (i) => "abcdefgh"[i & 7] + (8 - (i >> 3)), indice = (s) => (8 - +s[1]) * 8 + "abcdefgh".indexOf(s[0]);
export const tabuleiro = (...l) => l.join("").split("");
export const CASA = { sopro: false, tras: true };
export function novo(b, casa = {}) { return { casa: { ...CASA, ...casa }, vistos: {}, finais: 0, sopraveis: [], b: b || Array.from({ length: 64 }, (_, i) => (!escura(i) ? "." : i >> 3 < 3 ? "b" : i >> 3 > 4 ? "w" : ".")), vez: 0, calmos: 0, ult: null, fim: null, n: 0 }; }
function calmas(b, i, s) {
  const d = dama(b[i]), l = [];
  for (const [dl, dc] of DIAG) { if (!d && dl !== (s ? 1 : -1)) continue; for (let x = (i >> 3) + dl, y = (i & 7) + dc; dentro(x, y) && b[x * 8 + y] === "."; x += dl, y += dc) { l.push({ path: [i, x * 8 + y], taken: [] }); if (!d) break; } } return l;
}
function capturas(t, de, s, tras = true) { // a peça comida fica no tabuleiro até ao fim da jogada e não se salta duas vezes
  const b = [...t], d = dama(b[de]), l = []; b[de] = ".";
  const anda = (i, path, taken) => {
    let foi = false; for (const [dl, dc] of DIAG) { if (!d && !tras && dl !== (s ? 1 : -1)) continue; let x = (i >> 3) + dl, y = (i & 7) + dc; if (d) while (dentro(x, y) && b[x * 8 + y] === ".") { x += dl; y += dc; } if (!dentro(x, y) || lado(b[x * 8 + y]) !== 1 - s) continue; const v = x * 8 + y, p = b[v];
      for (let u = x + dl, w = y + dc; dentro(u, w) && b[u * 8 + w] === "."; u += dl, w += dc) { foi = true; b[v] = "x"; anda(u * 8 + w, [...path, u * 8 + w], [...taken, v]); b[v] = p; if (!d) break; } }
    if (!foi && taken.length) l.push({ path, taken });
  }; anda(de, [de], []); return l;
}
export function lances(b, s, tras = true) {
  let mais = 0; const cap = [], cal = []; for (let i = 0; i < 64; i++) if (lado(b[i]) === s) { for (const m of capturas(b, i, s, tras)) { mais = Math.max(mais, m.taken.length); cap.push(m); } if (!mais) cal.push(...calmas(b, i, s)); }
  if (!mais) return cal; const l = cap.filter((m) => m.taken.length === mais); if (tras) return l; const damas = (m) => m.taken.reduce((n, i) => n + dama(b[i]), 0), d = Math.max(...l.map(damas)); return l.filter((m) => damas(m) === d);
}
function aplica(b, m, s) { const n = [...b], de = m.path[0], a = m.path.at(-1); let p = n[de]; n[de] = "."; for (const t of m.taken) n[t] = "."; const coroa = !dama(p) && a >> 3 === (s ? 7 : 0); if (coroa) p = p.toUpperCase(); n[a] = p; return [n, coroa]; }
// Com sopro ninguém é obrigado a comer, mas quem podia e não comeu perde essa peça se o outro soprar
export function possiveis(e) { const { sopro, tras } = e.casa; if (!sopro) return lances(e.b, e.vez, tras); const l = []; for (let i = 0; i < 64; i++) if (lado(e.b[i]) === e.vez) l.push(...capturas(e.b, i, e.vez, tras), ...calmas(e.b, i, e.vez)); return l; }
// Duas damas (ou uma) contra uma ou duas, com uma pedra no máximo de um dos lados: já não se ganha
const semGanho = (b) => { const n = [0, 0], d = [0, 0]; for (const p of b) { const q = lado(p); if (q >= 0) { n[q]++; if (dama(p)) d[q]++; } } return d[0] > 0 && d[1] > 0 && n[0] <= 2 && n[1] <= 2 && (n[0] === d[0] || n[1] === d[1]); };
function fecha(r, s) {
  if (!r.b.some((p) => lado(p) === r.vez)) r.fim = { quem: s, porque: "comeu tudo" }; else if (!possiveis(r).length) r.fim = { quem: s, porque: "sem lances" }; else if (r.calmos >= CALMOS) r.fim = { quem: null, porque: "20 lances sem comer" }; else if (r.finais >= FINAL) r.fim = { quem: null, porque: "final empatado" };
  else { const k = r.b.join("") + r.vez; r.vistos = { ...(r.calmos ? r.vistos : {}), [k]: (r.calmos ? r.vistos[k] || 0 : 0) + 1 }; if (r.vistos[k] >= 3) r.fim = { quem: null, porque: "posição repetida" }; } return r;
}
export function joga(e, path) {
  if (e.fim) throw new Error("o jogo acabou"); const l = possiveis(e), m = l.find((x) => x.path.length === path.length && x.path.every((v, i) => v === path[i])); if (!m) throw new Error("lance ilegal");
  const s = e.vez, pedra = !dama(e.b[path[0]]), [b, coroa] = aplica(e.b, m, s), sg = semGanho(b), podiam = e.casa.sopro && !m.taken.length ? [...new Set(l.filter((x) => x.taken.length).map((x) => x.path[0]))].map((i) => (i === path[0] ? path.at(-1) : i)) : [];
  return fecha({ ...e, b, vez: 1 - s, calmos: pedra || m.taken.length ? 0 : e.calmos + 1, finais: sg && !m.taken.length ? e.finais + 1 : 0, sopraveis: podiam, ult: m, coroa, soprada: null, fim: null, n: e.n + 1 }, s);
}
export function sopra(e, i) { if (e.fim || !e.sopraveis.includes(i)) throw new Error("essa não se sopra"); const b = [...e.b]; b[i] = "."; const r = { ...e, b, sopraveis: [], soprada: i }; if (!b.some((p) => lado(p) === 1 - e.vez)) r.fim = { quem: e.vez, porque: "comeu tudo" }; else if (!possiveis(r).length) r.fim = { quem: 1 - e.vez, porque: "sem lances" }; return r; }
const vale = (b, s) => { let v = 0; for (let i = 0; i < 64; i++) { const p = b[i], q = lado(p); if (q < 0) continue; const l = i >> 3, c = i & 7, x = dama(p) ? 330 : 100 + (q ? l : 7 - l) * 4 + (c > 1 && c < 6 ? 3 : 0) + (l === (q ? 0 : 7) ? 9 : 0); v += q === s ? x : -x; } return v; };
function procura(b, s, n, al, be, t) { const l = lances(b, s, t); if (!l.length) return -9000 - n; if (n <= 0 && !l[0].taken.length) return vale(b, s); if (n < -6) return vale(b, s); for (const m of l) { const v = -procura(aplica(b, m, s)[0], 1 - s, n - 1, -be, -al, t); if (v >= be) return v; if (v > al) al = v; } return al; }
export function pensa(e, { r = Math.random, fundo = 4, folga = 14 } = {}) { // adversário de nível médio: às vezes escolhe um lance quase tão bom como o melhor
  const t = e.casa.tras, l = lances(e.b, e.vez, t); if (l.length < 2) return l[0] || null; const n = l.map((m) => ({ m, v: -procura(aplica(e.b, m, e.vez)[0], 1 - e.vez, fundo, -1e5, 1e5, t) })), x = Math.max(...n.map((q) => q.v)), b = n.filter((q) => q.v >= x - folga); return b[Math.floor(r() * b.length)].m;
}
