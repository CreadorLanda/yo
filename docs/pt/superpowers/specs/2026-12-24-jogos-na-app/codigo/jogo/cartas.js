// Cartas desenhadas em código. Unidades: 240 × 364. Tudo SVG, sem imagens.
import { retrato } from "./gente.js";
export const W = 240, H = 364;
export const P = { papel: "#FFFCF6", tinta: "#1B1026", verm: "#D8291C", amar: "#FFB90F", vinho: "#7A1238", violeta: "#5B3DF5", violetaE: "#2A1A78" };

/* ---------- naipes ---------- */
export const NAIPE = {
  copas: { cor: P.verm, d: "M50 95 L10 50 C-5 33 5 7 28 7 C39 7 46 13 50 21 C54 13 61 7 72 7 C95 7 105 33 90 50 Z" },
  espadas: { cor: P.tinta, d: "M50 3 C59 21 93 38 93 62 C93 77 82 85 71 85 C64 85 59 82 55 77 L61 97 H39 L45 77 C41 82 36 85 29 85 C18 85 7 77 7 62 C7 38 41 21 50 3 Z" },
  ouros: { cor: P.verm, d: "M50 2 L89 50 L50 98 L11 50 Z" },
  paus: { cor: P.tinta, d: "M50 4 A22 22 0 0 1 69.500 36.300 A22 22 0 1 1 57 74 L62 97 H38 L43 74 A22 22 0 1 1 30.500 36.300 A22 22 0 0 1 50 4 Z" },
};
export const ORDEM = ["A", "7", "K", "J", "Q", "6", "5", "4", "3", "2"];
export const PONTOS = { A: 11, 7: 10, K: 4, J: 3, Q: 2 };
/* A Ojuju tem um A e um K que não se leem num canto de carta: desenhei os dois. */
const LETRA = { A: "M0 60 L16 0 H42 L58 60 H37 L34 47 H24 L21 60 Z M29 15 L25.500 34 H32.500 Z", K: "M0 0 H20 V20 L33 0 H57 L38 27 L59 60 H35 L23 39 L20 43 V60 H0 Z" };
const indice = (r, x, y, h, cor) => LETRA[r] ? `<path transform="translate(${x} ${y - h}) scale(${h / 60})" fill-rule="evenodd" d="${LETRA[r]}" fill="${cor}"/>` : `<text x="${x - 2}" y="${y}" font-family="Ojuju" font-weight="800" font-size="${h * 1.41}" fill="${cor}">${r}</text>`;
const naipe = (n, x, y, t, cor, extra = "") => `<g transform="translate(${x - t / 2} ${y - t / 2}) scale(${t / 100})"><path d="${NAIPE[n].d}" fill="${cor || NAIPE[n].cor}" ${extra}/></g>`;

/* Barra de pontos: um triângulo por ponto, na borda esquerda, a parte da carta que se vê na mão. */
function barra(n, pts, cor) {
  const passo = (H - 34) / 11, y0 = 17; let s = "";
  for (let i = 0; i < pts; i++) { const y = y0 + i * passo; s += `<path d="M0 ${y.toFixed(1)} L13 ${(y + passo / 2).toFixed(1)} L0 ${(y + passo).toFixed(1)} Z" fill="${cor}"/>`; }
  return s;
}

/* Tecido geométrico: losangos e triângulos encaixados, desenhado de raiz. */
export function tecido(id, a, b, c, e = 1) {
  const t = 40 * e, h = t / 2, q = t / 4;
  return `<pattern id="${id}" width="${t}" height="${t}" patternUnits="userSpaceOnUse"><rect width="${t}" height="${t}" fill="${a}"/>
  <path d="M${h} 0 L${t} ${h} L${h} ${t} L0 ${h} Z" fill="${b}"/><path d="M${h} ${q * .9} L${t - q * .9} ${h} L${h} ${t - q * .9} L${q * .9} ${h} Z" fill="${a}"/>
  <path d="M${h} ${q * 1.55} L${t - q * 1.55} ${h} L${h} ${t - q * 1.55} L${q * 1.55} ${h} Z" fill="${c}"/>
  <path d="M0 0 L${q} 0 L0 ${q} Z M${t} 0 L${t - q} 0 L${t} ${q} Z M0 ${t} L${q} ${t} L0 ${t - q} Z M${t} ${t} L${t - q} ${t} L${t} ${t - q} Z" fill="${c}"/></pattern>`;
}

/* ---------- figuras ---------- */
// Cada figura é meio corpo, repetido de cabeça para baixo do outro lado da diagonal.
function figura(r, n, id) {
  const verm = NAIPE[n].cor === P.verm, A = verm ? P.verm : P.tinta, B = verm ? P.tinta : P.verm, pele = { copas: "#7B4326", espadas: "#4F2A1C", ouros: "#94562F", paus: "#643520" }[n], sombra = { copas: "#5C2F1A", espadas: "#371B12", ouros: "#713E20", paus: "#482413" }[n];
  const olhos = (y, d = 13) => `<path d="M${150 - d - 8} ${y} q8 -7 16 0 M${150 + d - 8} ${y} q8 -7 16 0" stroke="${P.tinta}" stroke-width="3.600" fill="none" stroke-linecap="round"/>`;
  const nariz = (y) => `<path d="M150 ${y} v13 q0 5 -6 5" stroke="${sombra}" stroke-width="3.600" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (r === "K") return `
    <path d="M66 214 L66 196 C70 160 104 152 128 150 L172 150 C198 152 236 160 240 200 L240 214 Z" fill="${A}"/>
    <path d="M112 151 L150 214 L188 151 Z" fill="${P.amar}"/><path d="M126 150 L150 192 L174 150 Z" fill="${P.papel}"/>
    <path d="M66 196 C70 172 86 162 104 156 L132 214 L66 214 Z" fill="url(#${id}t)"/><path d="M240 200 C236 172 214 160 196 156 L168 214 L240 214 Z" fill="url(#${id}t)"/>
    <rect x="133" y="126" width="34" height="34" rx="8" fill="${sombra}"/>
    <path d="M118 74 H182 V112 C182 134 168 146 150 146 C132 146 118 134 118 112 Z" fill="${pele}"/>
    <path d="M118 104 C124 112 132 113 138 111 C146 108 154 108 162 111 C168 113 176 112 182 104 V116 C182 142 168 158 150 158 C132 158 118 142 118 116 Z" fill="${P.tinta}"/>
    <path d="M141 122 q9 6 18 0" stroke="${pele}" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${olhos(92)}${nariz(92)}
    <path d="M110 76 L104 26 C118 18 182 18 196 26 L190 76 Z" fill="${A}"/>
    <path d="M108.500 62 H191.500 L190 76 H110 Z" fill="${P.amar}"/><path d="M104 26 C118 18 182 18 196 26 L195 34 C180 27 120 27 105 34 Z" fill="${P.amar}"/>
    ${[0, 1, 2, 3, 4].map((i) => `<path d="M${112 + i * 15.6} 60 l7.800 -22 l7.800 22 Z" fill="${i % 2 ? P.papel : B}"/>`).join("")}`;
  if (r === "Q") return `
    <path d="M70 214 C74 178 104 164 130 160 L170 160 C196 164 230 178 236 214 Z" fill="url(#${id}t)"/>
    <path d="M150 20 C104 20 92 58 100 92 C104 112 112 122 118 130 L182 130 C188 122 196 112 200 92 C208 58 196 20 150 20 Z" fill="${P.tinta}"/>
    ${[-2, -1, 0, 1, 2].map((i) => `<path d="M${150 + i * 9} 70 C${150 + i * 13} 52 ${150 + i * 19} 40 ${150 + i * 22} ${31 + Math.abs(i) * 5}" stroke="${i % 2 ? P.amar : A === P.tinta ? P.verm : A}" stroke-width="4.500" fill="none" stroke-linecap="round" stroke-dasharray="0 9"/>`).join("")}
    <rect x="135" y="120" width="30" height="46" rx="7" fill="${sombra}"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="${130 - i * 2}" y="${137 + i * 8}" width="${40 + i * 4}" height="6.200" rx="3.100" fill="${i % 2 ? (A === P.tinta ? P.verm : A) : P.amar}"/>`).join("")}
    <path d="M121 78 C121 62 179 62 179 78 V102 C179 124 166 136 150 136 C134 136 121 124 121 102 Z" fill="${pele}"/>
    <path d="M119 82 C124 62 176 62 181 82 C170 74 130 74 119 82 Z" fill="${P.amar}"/>
    ${olhos(98, 14)}<path d="M150 98 v11 q0 4 -5 4" stroke="${sombra}" stroke-width="3.400" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M140 121 q5 -4 10 -1 q5 -3 10 1 q-10 9 -20 0 Z" fill="${verm ? P.verm : "#B3261A"}"/>
    <circle cx="114" cy="118" r="8" fill="${P.amar}"/><circle cx="186" cy="118" r="8" fill="${P.amar}"/><circle cx="114" cy="118" r="3" fill="${P.tinta}"/><circle cx="186" cy="118" r="3" fill="${P.tinta}"/>`;
  return `
    <path d="M72 214 C74 176 104 160 128 156 L172 156 C198 160 232 176 236 214 Z" fill="${P.amar}"/>
    <path d="M100 168 L122 158 L150 214 L118 214 Z" fill="${A}"/><path d="M200 168 L178 158 L150 214 L182 214 Z" fill="${A}"/>
    <path d="M128 156 L150 188 L172 156 Z" fill="${P.papel}"/>
    <rect x="135" y="126" width="30" height="36" rx="8" fill="${sombra}"/>
    <path d="M120 72 H180 V104 C180 128 167 142 150 142 C133 142 120 128 120 104 Z" fill="${pele}"/>
    <path d="M114 102 a7 9 0 0 1 7 -9 v18 a7 9 0 0 1 -7 -9 Z M186 102 a7 9 0 0 0 -7 -9 v18 a7 9 0 0 0 7 -9 Z" fill="${pele}"/>
    ${olhos(98)}${nariz(98)}<path d="M141 126 q9 6 18 0" stroke="${P.tinta}" stroke-width="3.600" fill="none" stroke-linecap="round"/>
    <path d="M116 82 C112 48 128 34 152 34 C178 34 190 50 184 82 Z" fill="${A}"/>
    <path d="M112 72 H188 V86 H112 Z" fill="url(#${id}t)"/>
    <path d="M176 46 C190 20 206 14 222 16 C220 34 206 50 184 58 Z" fill="${B}"/><path d="M182 52 C194 36 206 26 218 20" stroke="${P.papel}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
}

const POS = { 2: [[0, -1], [0, 1]], 3: [[0, -1], [0, 0], [0, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
let conta = 0;
export function cartaSueca(r, n) {
  const id = "c" + ++conta, cor = NAIPE[n].cor, pts = PONTOS[r] || 0, meio = [152, 182]; let arte = "";
  if (POS[r]) arte = POS[r].map(([x, y]) => `<g transform="translate(${meio[0] + x * 40} ${meio[1] + y * (r === "2" ? 78 : 112)})${y > 0 ? " rotate(180)" : ""}">${naipe(n, 0, 0, r === "2" ? 104 : r === "3" ? 88 : 70)}</g>`).join("");
  else if (r === "A" || r === "7") {
    // As duas cartas que mandam: o naipe em grande, cheio de tecido.
    const t = r === "A" ? 164 : 132, x = meio[0], y = meio[1];
    arte = `<clipPath id="${id}k"><path transform="translate(${x - t / 2} ${y - t / 2}) scale(${t / 100})" d="${NAIPE[n].d}"/></clipPath>${naipe(n, x, y, t)}
      <g clip-path="url(#${id}k)"><rect x="40" y="60" width="220" height="250" fill="url(#${id}t)"/></g>${naipe(n, x, y, t, "none", `stroke="${cor}" stroke-width="${900 / t}"`)}`;
    if (r === "7") arte += [[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1]].map(([a, b]) => `<g transform="translate(${x + a * 52} ${y + b * 130})${b > 0 ? " rotate(180)" : ""}">${naipe(n, 0, 0, 46)}</g>`).join("");
  } else {
    arte = `<clipPath id="${id}a"><path d="M60 0 H240 V150 L60 214 Z"/></clipPath><g id="${id}f" clip-path="url(#${id}a)">${figura(r, n, id)}</g>
      <use href="#${id}f" transform="rotate(180 150 182)"/><path d="M58 215 L242 149" stroke="${P.papel}" stroke-width="7"/>`;
  }
  const canto = indice(r, 21, 72, 52, cor) + naipe(n, 43, 106, 42);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs>${tecido(id + "t", cor === P.verm ? P.verm : P.tinta, P.amar, cor === P.verm ? P.tinta : P.verm, r === "A" ? .92 : .8)}<clipPath id="${id}r"><rect width="${W}" height="${H}" rx="22"/></clipPath></defs>
    <g clip-path="url(#${id}r)"><rect width="${W}" height="${H}" fill="${P.papel}"/>${arte}${barra(n, pts, cor)}${canto}</g></svg>`;
}

/* Verso comum: violeta do Zwo, tecido e o Z. */
export function verso(c = { escuro: P.tinta, a: P.violeta, b: "#B3A2FF" }) {
  const id = "v" + ++conta;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs>${tecido(id + "t", c.escuro, c.a, c.b, 1)}<clipPath id="${id}r"><rect width="${W}" height="${H}" rx="22"/></clipPath></defs><g clip-path="url(#${id}r)"><rect width="${W}" height="${H}" fill="${P.papel}"/>
  <rect x="13" y="13" width="${W - 26}" height="${H - 26}" rx="12" fill="url(#${id}t)"/><path d="M120 98 L176 182 L120 266 L64 182 Z" fill="${P.papel}"/><path d="M120 116 L164 182 L120 248 L76 182 Z" fill="${P.tinta}"/>
  <path d="M102 162 H138 L102 202 H138" stroke="${P.papel}" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
}

/* ---------- Maka ---------- */
// Quatro forças, quatro formas: lê-se sem depender da cor.
export const COR = {
  flor: { claro: "#FF3D73", tom: "#E8285F", pano: "#C4124A", fundo: "#A30B3B", nome: "Flor", sobre: "#FFFCF6", linha: "#FF8FB0" },
  sol: { claro: "#FFBE1A", tom: "#F7A800", pano: "#F0A000", fundo: "#D98B00", nome: "Sol", sobre: P.tinta, linha: "#FFE08A" },
  mata: { claro: "#0FAE62", tom: "#089653", pano: "#067A44", fundo: "#056236", nome: "Folha", sobre: "#FFFCF6", linha: "#5FD69A" },
  noite: { claro: "#5B3DF5", tom: "#4A2FD1", pano: "#3B26A6", fundo: "#2E1F7D", nome: "Lua", sobre: "#FFFCF6", linha: "#9680FF" },
};
export const CORES = ["flor", "sol", "mata", "noite"];
const petalas = [0, 1, 2, 3, 4].map((i) => `<ellipse cx="0" cy="-27" rx="19.500" ry="24" transform="rotate(${i * 72})"/>`).join("");
export const forma = {
  flor: (x, y, t, c, m = "") => `<g transform="translate(${x} ${y + t * .03}) scale(${t / 100})" fill="${c}">${petalas}<circle r="14"/>${m ? `<circle r="10" fill="${m}"/>` : ""}</g>`,
  sol: (x, y, t, c) => `<g transform="translate(${x} ${y}) scale(${t / 100})" fill="${c}"><circle r="29"/>${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M-8.500 -35 L0 -51 L8.500 -35 Z" transform="rotate(${i * 45})"/>`).join("")}</g>`,
  mata: (x, y, t, c) => `<g transform="translate(${x} ${y}) scale(${t / 100})" fill="${c}"><path d="M-44 44 C-58 -12 -14 -50 46 -46 C50 14 12 58 -44 44 Z"/></g>`,
  noite: (x, y, t, c) => `<g transform="translate(${x} ${y}) scale(${t / 100})" fill="${c}"><path d="M8 -48 A48 48 0 1 0 47 17 A38 38 0 1 1 8 -48 Z"/></g>`,
};
const mais = (x, y, t, c) => `<path d="M${x - t / 2} ${y - t * .19} H${x - t * .19} V${y - t / 2} H${x + t * .19} V${y - t * .19} H${x + t / 2} V${y + t * .19} H${x + t * .19} V${y + t / 2} H${x - t * .19} V${y + t * .19} H${x - t / 2} Z" fill="${c}"/>`;
const salta = (x, y, t, c) => `<g transform="translate(${x} ${y}) scale(${t / 100})"><path d="M-40 36 V6 A33 33 0 0 1 26 6 V8" stroke="${c}" stroke-width="25" fill="none"/><path d="M-6 2 H58 L26 42 Z" fill="${c}"/></g>`;
const meiaVolta = (c) => `<path d="M-42 10 V0 A20 20 0 0 1 -22 -20 H8" stroke="${c}" stroke-width="22" fill="none"/><path d="M2 -50 V10 L46 -20 Z" fill="${c}"/>`;
const volta = (x, y, t, c) => `<g transform="translate(${x} ${y}) scale(${t / 100})">${meiaVolta(c)}<g transform="rotate(180)">${meiaVolta(c)}</g></g>`;
const ZERO = "M17 0C28.500 0 34 7.500 34 20S28.500 40 17 40 0 32.500 0 20 5.500 0 17 0Zm0 10.500c-3.400 0-4.600 3.600-4.600 9.500s1.200 9.500 4.600 9.500 4.600-3.600 4.600-9.500-1.200-9.500-4.600-9.500Z"; // o zero da Ojuju lê-se mal: desenhei outro
const num = (v, x, y, t, c, a = "middle") => v === "0" ? `<path transform="translate(${x - (a === "middle" ? 17 * t * .0175 : 0)} ${y - t * .7}) scale(${t * .0175})" fill-rule="evenodd" d="${ZERO}" fill="${c}"/>` : `<text x="${x}" y="${y}" text-anchor="${a}" font-family="Ojuju" font-weight="800" font-size="${t}" fill="${c}">${v}</text>`;
function simbolo(v, x, y, t, c) {
  if (v === "salta") return salta(x, y, t * .62, c);
  if (v === "volta") return volta(x, y, t * .72, c);
  if (v === "+2") return mais(x - t * .3, y + t * .02, t * .26, c) + num("2", x + t * .15, y + t * .295, t * .84, c);
  return num(v, x, y + t * .352, t, c);
}
export function cartaMaka(cor, v) {
  const id = "m" + ++conta, moldura = `<clipPath id="${id}r"><rect width="${W}" height="${H}" rx="24"/></clipPath><clipPath id="${id}i"><rect x="9" y="9" width="${W - 18}" height="${H - 18}" rx="16"/></clipPath>`;
  if (cor === "zwo") {
    const f = COR; let arte;
    if (v === "muda") arte = `<g>${CORES.map((k, i) => { const x = i % 2, y = i >> 1; return `<rect x="${x * 120}" y="${y * 182}" width="120" height="182" fill="${f[k].claro}"/>` + forma[k](64 + x * 112, 76 + y * 212, 84, f[k].sobre); }).join("")}</g><path d="M120 104 L180 182 L120 260 L60 182 Z" fill="${P.tinta}"/><path d="M100 158 H140 L100 206 H140" stroke="${P.papel}" stroke-width="15" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    else { // Maka: o nó das quatro forças
      const L = [["flor", "M-10 118 C66 112 92 128 98 176 C104 232 164 240 176 192 C184 156 138 136 116 170"], ["sol", "M250 128 C184 124 170 156 152 202 C134 252 74 244 72 200 C72 160 124 152 136 188"], ["mata", "M-10 290 C58 292 94 262 106 222 C118 174 170 150 186 188 C198 224 152 248 130 218"], ["noite", "M250 278 C194 280 164 256 138 230 C100 198 74 160 108 142 C140 130 154 166 132 192"]];
      arte = `<rect width="${W}" height="${H}" fill="${P.tinta}"/>` + L.map(([k, d]) => `<path d="${d}" stroke="${P.tinta}" stroke-width="40" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${f[k].claro}" stroke-width="27" fill="none" stroke-linecap="round"/>`).join("");
    }
    const c = v === "muda" ? "" : mais(37, 53, 27, P.papel) + num("4", 56, 79, 76, P.papel, "start");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs>${moldura}</defs><g clip-path="url(#${id}r)"><rect width="${W}" height="${H}" fill="${P.papel}"/><g clip-path="url(#${id}i)">${arte}${c}</g></g></svg>`;
  }
  const k = COR[cor], s = k.sobre, canto = (v === "salta" ? salta(46, 52, 46, s) : v === "volta" ? volta(46, 52, 48, s) : v === "+2" ? mais(34, 53, 24, s) + num("2", 49, 78, 72, s, "start") : num(v, 46, 79, 80, s)) + forma[cor](46, 110, 34, s);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs>${moldura}</defs><g clip-path="url(#${id}r)"><rect width="${W}" height="${H}" fill="${P.papel}"/><g clip-path="url(#${id}i)"><rect width="${W}" height="${H}" fill="${k.claro}"/>${forma[cor](152, 224, 292, k.tom)}
    ${simbolo(v, 136, 214, 230, s)}${canto}</g></g></svg>`;
}

/* Quem ganha entra no baralho: meio corpo repetido, como as figuras da Sueca. */
export function cartaHeroi(q, jogo, q2 = q) { // com par, uma metade para cada um
  const id = "h" + ++conta, cor = { maka: ["#1B1026", "#FF3D73", P.amar], sueca: [P.verm, P.amar, P.tinta], xadrez: ["#87290F", P.amar, P.papel], damas: ["#0B4F5C", P.amar, "#CDEBDD"], quatro: ["#1B3FA8", "#FF6FA5", P.papel] }[jogo], meia = (x) => { const r = retrato(x); return `<g clip-path="url(#${id}a)"><g transform="translate(-27 -24) scale(2.880)">${r.slice(r.indexOf(">") + 1, r.lastIndexOf("</svg>"))}</g></g>`; };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs>${tecido(id + "t", cor[0], cor[1], cor[2], .75).replace("<pattern ", `<pattern patternTransform="scale(1 ${(H / 360).toFixed(4)})" `)}<clipPath id="${id}r"><rect width="${W}" height="${H}" rx="22"/></clipPath><clipPath id="${id}a"><path d="M20 20 H220 V152 L20 212 Z"/></clipPath></defs><g clip-path="url(#${id}r)"><rect width="${W}" height="${H}" fill="${P.papel}"/><rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="13" fill="url(#${id}t)"/>
  <rect x="20" y="20" width="200" height="${H - 40}" rx="6" fill="${P.papel}"/>${meia(q)}<g transform="rotate(180 120 182)">${meia(q2)}</g><path d="M15 213.500 L225 150.500" stroke="${P.amar}" stroke-width="9"/><path d="M15 213.500 L225 150.500" stroke="${P.tinta}" stroke-width="9" stroke-dasharray="8 8"/></g></svg>`;
}
