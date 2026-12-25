// Os jogos: nome, pano, regras em palavras simples e regras da casa que a mesa liga ou desliga antes de começar.
import { PANOS } from "./pano.js"; import { No } from "./mola.js"; import { html, carta } from "./nucleo.js"; import { cartaMaka, cartaSueca } from "./cartas.js"; import { peca, rolha, botaoPeca } from "./pecas.js";
export const LV = "M0 0 H23 L30.500 33 L38 0 H60 L42 60 H18 Z"; // o V da Ojuju lê-se U: desenhei outro
export const JOGOS = {
  maka: { nome: "Maka", l1: "Livra-te das cartas", l2: "2 a 4 pessoas", c: "#FFB90F", s: "#1B1026", b: PANOS.maka, max: 4,
    regras: ["Joga uma carta da mesma força ou com o mesmo valor.", "Se nenhuma servir, tiras uma do monte.", "Com uma só carta, grita Maka. Se te apanham antes, tiras duas.", "Quem acaba primeiro ganha os pontos que ficaram nas mãos dos outros."],
    casa: [{ id: "acumula", t: "Acumular", d: "+2 em cima de +2", de: true }, { id: "duvida", t: "Duvidar", d: "+4 pode ser bluff", de: true }, { id: "entra", t: "Fora da vez", d: "Carta igual entra", de: true }, { id: "troca", t: "Trocar mãos", d: "Com o 7 e o 0", de: false }] },
  sueca: { nome: "Sueca", l1: "Aos pares, com trunfo", l2: "4 pessoas", c: "#7A1238", s: "#FFFCF6", b: PANOS.sueca, max: 4,
    regras: ["Jogas com quem está à tua frente.", "Tens de assistir ao naipe que abriu. Se não tiveres, jogas o que quiseres.", "O Ás vale 11, a Manilha 10, o Rei 4, o Valete 3 e a Dama 2.", "61 pontos dão um jogo, 91 dão dois, todas as vazas dão quatro.", "Se o resto já está decidido, mostram-se as cartas e acaba ali."],
    casa: [{ id: "curta", t: "Partida curta", d: "Acaba aos dois jogos, não aos quatro", de: false }, { id: "vista", t: "Pontos à vista", d: "O pano vai contando", de: true }] },
  xadrez: { nome: "Xadrez", l1: "Um contra um", l2: "Com ou sem relógio", c: "#A93F22", s: "#FFFCF6", b: PANOS.xadrez, max: 2,
    regras: ["O soba é o rei. Se não tiver fuga, acabou.", "A palanca salta em L, por cima das outras.", "Toca numa peça para veres onde pode ir, ou arrasta-a.", "Se o teu tempo acabar e o outro só tiver o rei, é empate."] },
  damas: { nome: "Damas", l1: "Com rolhas", l2: "Um contra um", c: "#0B4F5C", s: "#FFFCF6", b: PANOS.damas, max: 2, m: true,
    regras: ["As rolhas andam na diagonal, para a frente.", "Comer é obrigatório, e pelo caminho que come mais.", "Quem chega ao fundo vira dama e anda as casas que quiser.", "Três vezes a mesma posição, ou um final que já ninguém ganha, é empate."],
    casa: [{ id: "tras", t: "Comer para trás", d: "A rolha simples também pode", nao: "As rolhas só comem para a frente, e entre dois caminhos iguais ganha o que leva mais damas", de: true }, { id: "sopro", t: "Soprar", d: "Quem não come perde a rolha", de: false }, { id: "tres", t: "Melhor de três", d: "Quem perde abre o seguinte", de: false }] },
  quatro: { nome: "4 em linha", h: "4 em<br>linha", l1: "Com botões", l2: "Um contra um", c: "#1B3FA8", s: "#FFFCF6", b: PANOS.quatro, max: 2, m: true,
    regras: ["Escolhe uma coluna e o botão cai até ao fundo.", "Ganha quem juntar quatro seguidos, em qualquer direção."],
    casa: [{ id: "puxa", t: "Puxar", d: "Tiras um botão teu da fila de baixo", de: false }, { id: "tres", t: "Melhor de três", d: "Quem perde abre o seguinte", de: true }] },
  verdade: { nome: "Verdade ou mentira", h: `<svg class="gl" viewBox="0 0 60 60" aria-hidden="true"><path d="${LV}" fill="currentColor"/></svg><span class="so-leitor">V</span>erdade ou mentira`, l1: "2 a 12 pessoas", c: "#067A44", s: "#FFFCF6", b: PANOS.verdade, max: 12, p: true, regras: ["Dizes três coisas. Duas são verdade.", "Os outros tentam apanhar a mentira."] },
};
export const JOGAVEIS = ["maka", "sueca", "xadrez", "damas", "quatro"];
const folha = (t, cor, tx) => `<svg viewBox="0 0 60 78"><rect width="60" height="78" rx="6" fill="${cor}"/>${t === "V" ? `<path d="${LV}" transform="translate(12 21) scale(.6)" fill="${tx}"/>` : `<text x="30" y="55" text-anchor="middle" font-family="Ojuju" font-weight="800" font-size="46" fill="${tx}">${t}</text>`}</svg>`;
// A arte de cada dobra: as peças do próprio jogo. Devolve os nós e o sítio de repouso, para poderem chegar e abanar.
export function arte(k, a) {
  const w = a.clientWidth, h = a.clientHeight, lg = Math.min(h * .55, (w - 172) * .48); a.textContent = "";
  const leque = (cs, larg, cx, cy, passo, R) => cs.map((svg, i) => { const g = (i - (cs.length - 1) / 2) * passo, rad = g * Math.PI / 180, e = carta(svg, larg); a.append(e); return { no: new No(e), x: cx + Math.sin(rad) * R, y: cy + R - Math.cos(rad) * R, r: g }; });
  const solta = (svg, t, x, y, r = 0) => { const e = html(`<div style="width:${t}px;height:${t}px;margin:${-t / 2}px 0 0 ${-t / 2}px">${svg}</div>`); a.append(e); return { no: new No(e), x, y, r }; }; let l = [];
  if (k === "maka") l = leque([cartaMaka("flor", "7"), cartaMaka("mata", "volta"), cartaMaka("noite", "2"), cartaMaka("zwo", "maka")], lg, w - lg * .98, h * .72, 9.5, 240);
  if (k === "sueca") l = leque([cartaSueca("K", "espadas"), cartaSueca("Q", "copas"), cartaSueca("A", "ouros")], lg, w - lg * .84, h * .73, 12, 240);
  if (k === "xadrez") { const u = Math.min(h * .4, (w - 186) / 3); a.innerHTML = [0, 1, 2].map((i) => `<i style="left:${w - u * (3 - i)}px;top:${h - u}px;width:${u}px;height:${u}px;background:${i % 2 ? "#FBCFA9" : "#DB6440"}"></i>`).join(""); l = [["w", "K"], ["b", "N"], ["w", "P"]].map(([c, p], i) => { const t = u * (p === "P" ? 1.3 : 1.78), e = html(`<div style="width:${t}px;height:${t}px;margin:${-t * .92}px 0 0 ${-t / 2}px;transform-origin:50% 92%">${peca(c, p)}</div>`); a.append(e); return { no: new No(e), x: w - u * (2.5 - i), y: h - u * .14, r: 0 }; }); }
  if (k === "damas") { const t = Math.min(h * (h < 130 ? .37 : .48), w * .35); l = [solta(rolha(1), t, w - t * 1.42, h - t * .3, -14), solta(rolha(0), t, w - t * .5, h - t * .42, 8), solta(rolha(0, true), t * 1.02, w - t * .78, h - t * 1.06, -6)]; }
  if (k === "quatro") { const t = Math.min(h * .3, w * .245); l = [[2.45, .3], [1.42, .92], [.76, 1.82], [.4, 2.76]].map(([x, y], i) => solta(botaoPeca(i === 1 ? 1 : 0), t, w - t * x, h - t * y, i * 24)); }
  if (k === "verdade") l = [["V", "#FFFCF6", "#067A44", -9], ["V", "#FFFCF6", "#067A44", 2], ["M", "#FF3D73", "#FFFCF6", 12]].map(([t, c, tx, r], i) => { const g = Math.min(h * .56, w * .118), e = html(`<div style="width:${g}px;margin:${-g * .65}px 0 0 ${-g / 2}px">${folha(t, c, tx)}</div>`); a.append(e); return { no: new No(e), x: w - g * 2.1 + i * g * .72, y: h * .56 + (i === 1 ? -5 : 3), r }; });
  l.forEach((o) => o.no.ja({ x: o.x, y: o.y, r: o.r })); return l;
}
// Um retalho pequeno com o emblema do jogo, para trocar de jogo no fim
export const emblema = { maka: () => cartaMaka("flor", "7"), sueca: () => cartaSueca("A", "ouros"), xadrez: () => peca("w", "N"), damas: () => rolha(0, true), quatro: () => botaoPeca(0) };
