// Maka: livrar-se das cartas. Quatro forças (Flor, Sol, Mata, Noite).
// Parte das regras do servidor (play/engine/uno.go) e junta as regras da casa, que quem abre a mesa liga ou desliga antes de dar cartas.
// Funções puras sobre um estado; devolvem os acontecimentos para animar.
import { baralha } from "./sorte.js";
export const FORCAS = ["flor", "sol", "mata", "noite"], partida = (n) => 50 * n; // a partida vai até 50 pontos por pessoa à mesa
export const CASA = { acumula: true, duvida: true, entra: true, troca: false };
export function baralho() { // 108: um zero e dois de cada um dos outros por força, quatro de cada coringa
  const l = []; let id = 0; const poe = (cor, v, n) => { for (let i = 0; i < n; i++) l.push({ id: id++, cor, v }); };
  for (const c of FORCAS) { poe(c, "0", 1); for (let n = 1; n <= 9; n++) poe(c, String(n), 2); poe(c, "salta", 2); poe(c, "volta", 2); poe(c, "+2", 2); }
  poe("zwo", "muda", 4); poe("zwo", "maka", 4); return l;
}
export function novo({ n = 4, r = Math.random, mao = 7, primeiro = 0, casa = {} } = {}) {
  if (n < 2 || n > 4) throw new Error("de 2 a 4 pessoas");
  const monte = baralha(baralho(), r), maos = Array.from({ length: n }, () => []);
  for (let k = 0; k < mao; k++) for (let i = 0; i < n; i++) maos[i].push(monte.pop());
  const k = monte.findLastIndex((c) => /^\d$/.test(c.v)), [topo] = monte.splice(k, 1); // a primeira é sempre um número
  return { n, casa: { ...CASA, ...casa }, maos, monte, pilha: [topo], cor: topo.cor, vez: primeiro, sentido: 1, r, tirou: null, conta: 0, tipo: null, duvidoso: null, chamou: Array(n).fill(false), exposto: null, fim: null };
}
export const topo = (e) => e.pilha.at(-1);
export function serve(e, c, mao = []) {
  if (e.conta) return e.casa.acumula && (c.v === "maka" || (e.tipo === "+2" && c.v === "+2")); // há uma conta em cima: só se responde com igual ou maior
  if (c.v === "muda") return true;
  if (c.v === "maka") return e.casa.duvida || !mao.some((x) => x.cor === e.cor); // com "duvidar", pode-se fazer bluff
  return c.cor === e.cor || c.v === topo(e).v;
}
export const jogaveis = (e, i) => e.maos[i].filter((c) => serve(e, c, e.maos[i]) && (e.tirou === null || e.tirou === c.id));
export const seguinte = (e, de = e.vez, k = 1) => (((de + e.sentido * k) % e.n) + e.n) % e.n;
function saca(e, i, n) {
  const l = [];
  while (l.length < n) { if (!e.monte.length) { const t = e.pilha.pop(); if (!e.pilha.length) { e.pilha.push(t); break; } e.monte = baralha(e.pilha, e.r); e.pilha = [t]; } l.push(e.monte.pop()); }
  e.maos[i].push(...l); if (l.length) { e.chamou[i] = false; if (e.exposto === i) e.exposto = null; } return l;
}
const mexeu = (e, i) => { if (e.exposto !== i) e.exposto = null; }, paga = (e, i, mais = 0) => { const n = e.conta + mais; e.conta = 0; e.tipo = null; e.duvidoso = null; return { t: "tira", quem: i, cartas: saca(e, i, n), castigo: true }; };
export function joga(e, i, id, cor, com) {
  if (e.fim !== null) throw new Error("o jogo acabou"); if (i !== e.vez) throw new Error("não é a tua vez");
  const k = e.maos[i].findIndex((c) => c.id === id), c = e.maos[i][k]; if (!c) throw new Error("não tens essa carta");
  if (!jogaveis(e, i).includes(c)) throw new Error("essa carta não serve");
  if (c.cor === "zwo" && !FORCAS.includes(cor)) throw new Error("falta escolher a força");
  const troca = e.casa.troca && c.v === "7" && e.maos[i].length > 1; if (troca && (!(com >= 0 && com < e.n) || com === i)) throw new Error("falta escolher com quem trocas");
  const tinha = e.maos[i].some((x) => x.cor === e.cor), seca = !e.conta; mexeu(e, i); e.maos[i].splice(k, 1); e.pilha.push(c); e.tirou = null; e.cor = c.cor === "zwo" ? cor : c.cor; e.duvidoso = null;
  const a = [{ t: "joga", quem: i, carta: c, cor: e.cor }], resta = e.maos[i].length, castiga = c.v === "+2" ? 2 : c.v === "maka" ? 4 : 0;
  if (!resta) { if (castiga) { e.conta += castiga; a.push(paga(e, seguinte(e))); } e.fim = i; e.exposto = null; a.push({ t: "fim", quem: i }); return a; } // o último +2 ou +4 ainda conta
  if (resta === 1) { if (!e.chamou[i]) e.exposto = i; a.push({ t: "ultima", quem: i, disse: e.chamou[i] }); } else e.chamou[i] = false;
  let passo = 1;
  if (c.v === "volta") { e.sentido *= -1; a.push({ t: "volta", sentido: e.sentido }); if (e.n === 2) passo = 2; }
  if (c.v === "salta") { a.push({ t: "salta", quem: seguinte(e) }); passo = 2; }
  if (castiga) {
    const q = seguinte(e); e.conta += castiga; e.tipo = c.v; if (c.v === "maka" && e.casa.duvida && seca) e.duvidoso = { quem: i, tinha };
    if (e.casa.acumula || e.duvidoso) a.push({ t: "conta", quem: q, n: e.conta, duvidar: !!e.duvidoso }); else { a.push(paga(e, q)); passo = 2; }
  }
  if (e.casa.troca && (troca || c.v === "0")) {
    if (troca) { [e.maos[i], e.maos[com]] = [e.maos[com], e.maos[i]]; a.push({ t: "troca", quem: i, com }); } else { const m = [...e.maos]; for (let x = 0; x < e.n; x++) e.maos[seguinte(e, x)] = m[x]; a.push({ t: "roda", sentido: e.sentido }); }
    e.exposto = null; e.maos.forEach((m, x) => (e.chamou[x] = m.length === 1)); // quem recebe uma só carta não é apanhado
  }
  e.vez = seguinte(e, i, passo); a.push({ t: "vez", quem: e.vez }); return a;
}
export function tira(e, i) { // uma carta; ou a conta toda, se houver
  if (i !== e.vez || e.fim !== null) throw new Error("não é a tua vez"); if (e.tirou !== null) throw new Error("já tiraste");
  mexeu(e, i); if (e.conta) { const a = [paga(e, i)]; e.vez = seguinte(e); a.push({ t: "vez", quem: e.vez }); return a; }
  const cartas = saca(e, i, 1), a = [{ t: "tira", quem: i, cartas }];
  if (cartas[0] && serve(e, cartas[0], e.maos[i])) { e.tirou = cartas[0].id; a.push({ t: "podes", quem: i, carta: cartas[0] }); } else { e.vez = seguinte(e); a.push({ t: "vez", quem: e.vez }); }
  return a;
}
export function passa(e, i) { if (i !== e.vez || e.tirou === null) throw new Error("tens de tirar primeiro"); mexeu(e, i); e.tirou = null; e.vez = seguinte(e); return [{ t: "vez", quem: e.vez }]; }
// Duvidar do +4: se quem o jogou tinha a força pedida, leva ele com tudo e jogas tu. Se não tinha, levas tu com mais duas.
export function duvida(e, i) {
  const d = e.duvidoso; if (!d || i !== e.vez) throw new Error("não há de que duvidar"); mexeu(e, i);
  if (d.tinha) return [{ t: "duvida", quem: i, de: d.quem, certo: true }, paga(e, d.quem), { t: "vez", quem: i }];
  const p = paga(e, i, 2); e.vez = seguinte(e); return [{ t: "duvida", quem: i, de: d.quem, certo: false }, p, { t: "vez", quem: e.vez }];
}
// Carta igual (mesma força e mesmo valor) entra fora da vez, e o jogo segue dali
export function podeEntrar(e, i) { const t = topo(e); return !e.casa.entra || i === e.vez || e.fim !== null || t.cor === "zwo" || (e.conta && t.v !== "+2") ? [] : e.maos[i].filter((c) => c.cor === t.cor && c.v === t.v); }
export function entra(e, i, id, com) { if (!podeEntrar(e, i).some((c) => c.id === id)) throw new Error("essa carta não entra"); e.vez = i; e.tirou = null; return [{ t: "entra", quem: i }, ...joga(e, i, id, undefined, com)]; }
// Gritar conta com uma carta, ou com duas na tua vez se uma delas servir
export const podeGritar = (e, i) => !e.chamou[i] && e.fim === null && (e.maos[i].length === 1 || (e.maos[i].length === 2 && e.vez === i && jogaveis(e, i).length > 0));
export const grita = (e, i) => { if (!podeGritar(e, i)) return false; e.chamou[i] = true; if (e.exposto === i) e.exposto = null; return true; };
export function apanha(e, por) { const q = e.exposto; if (q === null || q === por || e.fim !== null) return []; e.exposto = null; return [{ t: "tira", quem: q, cartas: saca(e, q, 2), castigo: true, apanhado: true }]; }
export function tempoAcabou(e) { const i = e.vez; if (e.tirou !== null) return passa(e, i); const a = tira(e, i); return a.at(-1).t === "podes" ? [a[0], ...passa(e, i)] : a; } // tira e passa
/* ---------- contas: quem acaba recebe o valor do que ficou nas mãos dos outros ---------- */
export const valor = (c) => (c.cor === "zwo" ? 50 : /\d/.test(c.v) ? +c.v : 20), pontos = (e) => e.maos.map((m) => m.reduce((a, c) => a + valor(c), 0)), ganho = (e) => pontos(e).reduce((a, b) => a + b, 0);
/* ---------- adversário simples ---------- */
export function corFavorita(mao) { const n = Object.fromEntries(FORCAS.map((c) => [c, 0])); for (const c of mao) if (c.cor !== "zwo") n[c.cor]++; return FORCAS.reduce((a, b) => (n[b] > n[a] ? b : a)); }
const menor = (e, i) => e.maos.map((m, k) => [m.length, k]).filter(([, k]) => k !== i).sort((a, b) => a[0] - b[0])[0][1];
export function pensa(e, i) { // guarda os coringas, livra-se da cor que mais tem, às vezes faz bluff e às vezes duvida
  const l = jogaveis(e, i), m = e.maos[i], perto = e.maos[seguinte(e)].length <= 2, escolhe = (c) => ({ t: "joga", id: c.id, cor: corFavorita(m.filter((x) => x !== c)), com: menor(e, i) });
  if (e.conta) { if (l.length) return escolhe(l.find((c) => c.v === "+2") || l[0]); if (e.duvidoso) { const n = e.maos[e.duvidoso.quem].length; if (e.r() < (n > 4 ? .3 : n > 2 ? .22 : .1)) return { t: "duvida" }; } return { t: "tira" }; }
  const honesto = !m.some((x) => x.cor === e.cor), q = l.filter((c) => c.v !== "maka" || honesto || e.r() < (perto ? .4 : .1)); if (!q.length) return { t: e.tirou === null ? "tira" : "passa" };
  const nota = (c) => (c.cor === "zwo" ? (perto && c.v === "maka" ? 40 : -20) : m.filter((x) => x.cor === c.cor).length * 3) + (/\d/.test(c.v) ? 0 : perto ? 12 : 2); return escolhe(q.reduce((a, b) => (nota(b) > nota(a) ? b : a)));
}
export const faz = (e, i, x) => (x.t === "joga" ? joga(e, i, x.id, x.cor, x.com) : x.t === "duvida" ? duvida(e, i) : x.t === "passa" ? passa(e, i) : tira(e, i));
