// Xadrez completo: roque, en passant, promoção, xeque, mate, afogamento, 50 lances e repetição. Casas 0–63, a8 = 0.
const LETRA = { P: "", N: "C", B: "B", R: "T", Q: "D", K: "R" }, COL = "abcdefgh";
export const casa = (i) => COL[i % 8] + (8 - (i >> 3)), indice = (s) => COL.indexOf(s[0]) + (8 - +s[1]) * 8;
const lado = (p) => (p === p.toUpperCase() ? "w" : "b"), outro = (l) => (l === "w" ? "b" : "w");
export function deFen(f = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1") {
  const [t, v, r, ep, m] = f.split(" "), b = []; for (const c of t.replace(/\//g, "")) if (/\d/.test(c)) for (let i = 0; i < +c; i++) b.push(null); else b.push(c);
  return { b, vez: v, roque: r === "-" ? "" : r, ep: ep === "-" ? -1 : indice(ep), meio: +m || 0, hist: [], vistos: {}, ini: f };
}
const CAV = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], DIA = [[1, 1], [1, -1], [-1, 1], [-1, -1]], RET = [[1, 0], [-1, 0], [0, 1], [0, -1]], TOD = [...DIA, ...RET];
export function atacada(e, i, por) {
  const x = i % 8, y = i >> 3, b = e.b, q = (c) => (por === "w" ? c : c.toLowerCase()), em = (a, c) => a >= 0 && a < 8 && c >= 0 && c < 8 ? b[c * 8 + a] : undefined, d = por === "w" ? 1 : -1;
  if (em(x - 1, y + d) === q("P") || em(x + 1, y + d) === q("P")) return true;
  for (const [a, c] of CAV) if (em(x + a, y + c) === q("N")) return true; for (const [a, c] of TOD) if (em(x + a, y + c) === q("K")) return true;
  for (const [dirs, t] of [[DIA, "B"], [RET, "R"]]) for (const [a, c] of dirs) for (let k = 1; k < 8; k++) { const p = em(x + a * k, y + c * k); if (p === undefined) break; if (p) { if (p === q(t) || p === q("Q")) return true; break; } }
  return false;
}
export const rei = (e, l) => e.b.indexOf(l === "w" ? "K" : "k"), emXeque = (e, l = e.vez) => atacada(e, rei(e, l), outro(l));
function pseudo(e, so = -1) {
  const m = [], b = e.b, w = e.vez === "w", d = w ? -8 : 8;
  for (let i = so >= 0 ? so : 0; i < (so >= 0 ? so + 1 : 64); i++) {
    const p = b[i]; if (!p || lado(p) !== e.vez) continue; const x = i % 8, y = i >> 3, t = p.toUpperCase(), poe = (j, extra) => m.push({ de: i, a: j, p, cap: b[j], ...extra });
    if (t === "P") {
      const fim = (j) => j < 8 || j > 55, vai = (j, ex) => fim(j) ? [..."QRBN"].forEach((q) => poe(j, { ...ex, prom: q })) : poe(j, ex);
      if (!b[i + d]) { vai(i + d); if (y === (w ? 6 : 1) && !b[i + 2 * d]) poe(i + 2 * d, { duplo: true }); }
      for (const s of [-1, 1]) if (x + s >= 0 && x + s < 8) { const j = i + d + s; if (b[j] && lado(b[j]) !== e.vez) vai(j); else if (j === e.ep) poe(j, { enp: true, cap: w ? "p" : "P" }); }
    } else {
      const dirs = { N: CAV, K: TOD, B: DIA, R: RET, Q: TOD }[t], ate = t === "N" || t === "K" ? 1 : 7;
      for (const [a, c] of dirs) for (let k = 1; k <= ate; k++) { const X = x + a * k, Y = y + c * k; if (X < 0 || X > 7 || Y < 0 || Y > 7) break; const j = Y * 8 + X; if (!b[j]) poe(j); else { if (lado(b[j]) !== e.vez) poe(j); break; } }
      if (t === "K") { const r = w ? "KQ" : "kq", o = outro(e.vez);
        if (e.roque.includes(r[0]) && !b[i + 1] && !b[i + 2] && !atacada(e, i, o) && !atacada(e, i + 1, o)) poe(i + 2, { roque: "K" });
        if (e.roque.includes(r[1]) && !b[i - 1] && !b[i - 2] && !b[i - 3] && !atacada(e, i, o) && !atacada(e, i - 1, o)) poe(i - 2, { roque: "Q" }); }
    }
  }
  return m;
}
function faz(e, m) {
  const b = e.b.slice(), w = e.vez === "w"; b[m.a] = m.prom ? (w ? m.prom : m.prom.toLowerCase()) : m.p; b[m.de] = null;
  if (m.enp) b[m.a + (w ? 8 : -8)] = null; if (m.roque === "K") { b[m.a - 1] = b[m.a + 1]; b[m.a + 1] = null; } if (m.roque === "Q") { b[m.a + 1] = b[m.a - 2]; b[m.a - 2] = null; }
  let r = e.roque; if (r) { const tira = { 60: "KQ", 4: "kq", 56: "Q", 63: "K", 0: "q", 7: "k" }; for (const c of (tira[m.de] || "") + (tira[m.a] || "")) r = r.replace(c, ""); }
  return { b, vez: outro(e.vez), roque: r, ep: m.duplo ? (m.de + m.a) / 2 : -1, meio: m.cap || m.p.toUpperCase() === "P" ? 0 : e.meio + 1, hist: e.hist, vistos: e.vistos, ini: e.ini };
}
export function lances(e, de = -1) { const l = e.vez; return pseudo(e, de).filter((m) => { const n = faz(e, m); return !atacada(n, rei(n, l), outro(l)); }); }
const chave = (e) => e.b.map((p) => p || ".").join("") + e.vez + e.roque + e.ep;
export function joga(e, m) {
  const tds = lances(e), v = tds.find((x) => x.de === m.de && x.a === m.a && (x.prom || "") === (m.prom || "")); if (!v) throw new Error("lance ilegal"); const n = faz(e, v), k = chave(n);
  n.vistos = { ...e.vistos, [k]: (e.vistos[k] || 0) + 1 }; const xeque = emXeque(n), fim = estado(n), t = v.p.toUpperCase();
  let s = v.roque === "K" ? "O-O" : v.roque === "Q" ? "O-O-O" : LETRA[t]; if (!v.roque) { if (t !== "P") { const g = tds.filter((x) => x !== v && x.p === v.p && x.a === v.a && x.de !== v.de); if (g.length) s += g.every((x) => x.de % 8 !== v.de % 8) ? COL[v.de % 8] : g.every((x) => x.de >> 3 !== v.de >> 3) ? 8 - (v.de >> 3) : casa(v.de); } else if (v.cap) s = COL[v.de % 8]; s += (v.cap ? "x" : "") + casa(v.a) + (v.prom ? "=" + LETRA[v.prom] : ""); }
  n.hist = [...e.hist, { ...v, san: s + (fim === "mate" ? "#" : xeque ? "+" : "") }]; return n;
}
export function estado(e) {
  if (!lances(e).length) return emXeque(e) ? "mate" : "afogado"; if (e.meio >= 100) return "50 lances"; if (Object.values(e.vistos).some((n) => n >= 3)) return "repetição";
  return semMate(e) ? "material" : null;
}
const semMate = (e) => { const r = e.b.map((p, i) => [p, i]).filter(([p]) => p && !/k/i.test(p)); return r.length === 0 || (r.length === 1 && /[bn]/i.test(r[0][0])) || r.every(([p, i]) => /b/i.test(p) && ((i >> 3) + (i % 8)) % 2 === ((r[0][1] >> 3) + (r[0][1] % 8)) % 2); };
// Acabou o tempo: só perde se do outro lado houver com que dar mate. Contra um rei sozinho é empate.
export const semTempo = (e, l = e.vez) => (semMate(e) || !e.b.some((p) => p && lado(p) !== l && !/k/i.test(p)) ? "empate" : "tempo");
// Voltar atrás, se o outro aceitar: refaz a partida até ao lance n
export function ate(e, n) { let r = deFen(e.ini); for (const m of e.hist.slice(0, n)) r = joga(r, m); return r; }
export function perft(e, n) { if (!n) return 1; let s = 0; for (const m of lances(e)) s += n === 1 ? 1 : perft(faz(e, m), n - 1); return s; }
const V = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
function avalia(e) { let s = 0; for (let i = 0; i < 64; i++) { const p = e.b[i]; if (!p) continue; const t = p.toUpperCase(), w = p === t, x = i % 8, y = w ? i >> 3 : 7 - (i >> 3), c = 3.5 - Math.max(Math.abs(x - 3.5), Math.abs((i >> 3) - 3.5)); const b = t === "P" ? (6 - y) * 7 + (x > 1 && x < 6 ? (6 - y) * 5 : 0) : t === "K" ? (y === 7 && (x > 5 || x < 3) ? 34 : -c * 14) : t === "Q" ? c * 3 : c * 11 + (y === 7 ? -12 : 0); s += w ? V[t] + b : -V[t] - b; } return e.vez === "w" ? s : -s; }
function busca(e, n, a, b, q) { // com procura de capturas no fim, para não oferecer peças
  if (n <= 0) { const v = avalia(e); if (v >= b || q <= 0) return v; a = Math.max(a, v); }
  let l = n > 0 ? lances(e) : lances(e).filter((m) => m.cap); if (n > 0 && !l.length) return emXeque(e) ? -99999 - n : 0; l.sort((x, y) => (y.cap ? V[y.cap.toUpperCase()] * 10 - V[y.p.toUpperCase()] : 0) - (x.cap ? V[x.cap.toUpperCase()] * 10 - V[x.p.toUpperCase()] : 0));
  for (const m of l) { const v = -busca(faz(e, m), n - 1, -b, -a, n > 0 ? q : q - 1); if (v >= b) return v; if (v > a) a = v; } return a;
}
export function pensa(e, { n = 2, r = Math.random } = {}) { const l = lances(e); let m = null, melhor = -Infinity; for (const x of l) { const v = -busca(faz(e, x), n - 1, -1e6, 1e6, 3) + r() * 18; if (v > melhor) { melhor = v; m = x; } } return m; }

// O mesmo, a largar o fio de tempos a tempos para a animação não parar
export async function pensaAosPoucos(e, { n = 2, r = Math.random } = {}) { const l = lances(e); let m = null, melhor = -Infinity, t = performance.now(); for (const x of l) { const v = -busca(faz(e, x), n - 1, -1e6, 1e6, 3) + r() * 18; if (v > melhor) { melhor = v; m = x; } if (performance.now() - t > 6) { await new Promise((f) => requestAnimationFrame(f)); t = performance.now(); } } return m; }
