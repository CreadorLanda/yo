// Peças de xadrez planas, em recorte, da mesma família das cartas. Caixa 100 × 100, base em y = 92.
import { P } from "./cartas.js";
const LADO = {
  w: { corpo: "#FFFCF6", sombra: "#E8D9CC", risco: "#1B1026", acento: "#FFB90F", seg: "#D8291C", olho: "#1B1026" },
  b: { corpo: "#24143A", sombra: "#160B26", risco: "#160B26", acento: "#FFB90F", seg: "#FF3D73", olho: "#FFFCF6" },
};
const base = "M26 92 C24 92 22.500 90.500 22.500 88.500 V85 C22.500 82 25 80 28 80 H72 C75 80 77.500 82 77.500 85 V88.500 C77.500 90.500 76 92 74 92 Z";
// corpo: silhueta (recebe contorno e sombra) · det: pormenores por cima
const FORMA = {
  P: { corpo: `${base} M36 80 C41 72 43 65 43.500 57 H56.500 C57 65 59 72 64 80 Z M50 26 A15.500 15.500 0 1 1 49.900 26 Z`, det: (c) => `<rect x="37" y="55" width="26" height="6.500" rx="3.200" fill="${c.acento}"/>` },
  R: { corpo: `${base} M30 80 C34 72 35 62 35 47 H65 C65 62 66 72 70 80 Z M27 24 H38 L43 33 H45.500 L45.500 24 H54.500 V33 H57 L62 24 H73 V38 L67 48 H33 L27 38 Z`, det: (c) => `<rect x="31.500" y="45" width="37" height="6.500" rx="3.200" fill="${c.acento}"/>${[0, 1, 2, 3].map((i) => `<path d="M${36.500 + i * 6.750} 70 l3.400 -10 l3.400 10 Z" fill="${c.seg}"/>`).join("")}` },
  B: { corpo: `${base} M34 80 C40 73 42.500 67 43.500 60 H56.500 C57.500 67 60 73 66 80 Z M50 17 C60 25 67 34 67 43 C67 52 60 59 50 59 C40 59 33 52 33 43 C33 34 40 25 50 17 Z`, det: (c) => `<path d="M58 28 L50 43" stroke="${c.risco === c.corpo ? c.acento : c.fenda}" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="15" r="5.500" fill="${c.acento}"/><rect x="36.500" y="57" width="27" height="6.500" rx="3.200" fill="${c.acento}"/>` },
  N: { corpo: `${base} M34 80 C35 71 40 66 43 59 C39 58 35 58 31 60.500 C27 63 22 61.500 20.500 58 C19 54.500 20.500 51.500 24 48.500 L37 36.500 C40 31.500 46 27.500 53 28.500 C64 30 70 41 70 54 C70 65 68 72 70 80 Z`,
    atras: (c) => [["M49 33 C51 15 66 6 86 13", 6.500], ["M55 33 C58 21 69 14 84 21", 5]].map(([d, w]) => `<path d="${d}" stroke="${c.risco}" stroke-width="${w + 5}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${c.acento}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`).join(""),
    det: (c) => `<path d="M58.500 31 C67 36 71 45 70.500 56 C70 63 69 68 69 73 C64 66 66 58 64 50 C62.500 43 60 37 58.500 31 Z" fill="${c.seg}"/><path d="M40.500 39 L27.500 52" stroke="${c.face}" stroke-width="4" stroke-linecap="round"/><circle cx="45" cy="42" r="2.700" fill="${c.olho}"/><path d="M50 30 C53 24 60 23 64 26 C62 32 57 35 52 35 Z" fill="${c.corpo}" stroke="${c.risco}" stroke-width="2.500" stroke-linejoin="round"/>` },
  Q: { corpo: `${base} M31 80 C38 73 41.500 69 43 64 H57 C58.500 69 62 73 69 80 Z M50 13 C66 13 75 23 75 35 C75 45 67 51 58 52.500 H42 C33 51 25 45 25 35 C25 23 34 13 50 13 Z M42.500 48 H57.500 V66 H42.500 Z`,
    det: (c) => `${[-3, -2, -1, 0, 1, 2, 3].map((i) => { const a = i * .46; return `<circle cx="${(50 + Math.sin(a) * 25.500).toFixed(2)}" cy="${(35.500 - Math.cos(a) * 22.500).toFixed(2)}" r="4" fill="${c.acento}"/>`; }).join("")}
      <path d="M39 42 C39 35 61 35 61 42 V45 C61 53 57 57 50 57 C43 57 39 53 39 45 Z" fill="${c.pele}"/><path d="M38 44 C39 34 61 34 62 44 C56 39.500 44 39.500 38 44 Z" fill="${c.acento}"/>
      <rect x="40.500" y="57" width="19" height="4.200" rx="2.100" fill="${c.seg}"/><rect x="39.500" y="62" width="21" height="4.200" rx="2.100" fill="${c.acento}"/><rect x="38.500" y="67" width="23" height="4.200" rx="2.100" fill="${c.seg}"/>` },
  K: { corpo: `${base} M29 80 C36 74 40 70 41 65 H59 C60 70 64 74 71 80 Z M29.500 15 C37 12 63 12 70.500 15 L64.500 39 H35.500 Z M38 38 H62 V52 C62 60 57 65 50 65 C43 65 38 60 38 52 Z`,
    det: (c) => `<path d="M39 40 H61 V50 C55 45.500 45 45.500 39 50 Z" fill="${c.pele}"/><path d="M34.300 34 H65.700 L64.500 40.500 H35.500 Z" fill="${c.acento}"/><path d="M29.500 15 C37 12 63 12 70.500 15 L69.300 19.500 C61 16.500 39 16.500 30.700 19.500 Z" fill="${c.acento}"/>
      ${[0, 1, 2, 3].map((i) => `<path d="M${34.500 + i * 7.750} 32.500 l3.900 -11.500 l3.900 11.500 Z" fill="${c.seg}"/>`).join("")}<path d="M50 2.500 L55.500 9 L50 15 L44.500 9 Z" fill="${c.acento}" stroke="${c.risco}" stroke-width="2.200" stroke-linejoin="round"/><rect x="36" y="65" width="28" height="6.500" rx="3.200" fill="${c.acento}"/>` },
};
let n = 0;
export function peca(lado, tipo) {
  const id = "p" + ++n, f = FORMA[tipo], w = lado === "w", c = { ...LADO[lado], fenda: w ? "#1B1026" : "#FFB90F", pele: w ? "#94562F" : "#5C2F1A", face: w ? "#E8D9CC" : "#FFFCF6" };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="${id}"><path d="${f.corpo}"/></clipPath></defs>${f.atras ? f.atras(c) : ""}
  <path d="${f.corpo}" fill="${c.risco}" stroke="${c.risco}" stroke-width="5.500" stroke-linejoin="round"/><path d="${f.corpo}" fill="${c.corpo}"/><g clip-path="url(#${id})"><path d="M56 0 H100 V100 H56 C61 70 61 30 56 0 Z" fill="${c.sombra}"/></g><path d="M23.500 85.500 H76.500" stroke="${c.acento}" stroke-width="0"/>${f.det(c)}</svg>`;
}

// Rolhas de garrafa: as Damas da rua. Um lado joga com a rolha de face, em metal; o outro com ela virada, a mostrar a cortiça. Distinguem-se pela cor e pela forma.
const pol = (a, r) => `${(50 + Math.sin(a) * r).toFixed(2)} ${(50 - Math.cos(a) * r).toFixed(2)}`, tomL = (t, claro, escuro) => { const h = (x, i) => parseInt(x.slice(1 + i * 2, 3 + i * 2), 16); return "#" + [0, 1, 2].map((i) => Math.round(h(escuro, i) + (h(claro, i) - h(escuro, i)) * t).toString(16).padStart(2, "0")).join(""); };
const DENTES = 21, LUZ = -Math.PI / 4, saia = (claro, escuro) => { // cada dente são duas faces, mais claras do lado da luz
  let s = ""; for (let i = 0; i < DENTES; i++) { const p = (Math.PI * 2) / DENTES, a = i * p; for (const [m, d] of [[-.5, -.62], [.5, .62]]) { const t = (1 + Math.cos(a + d - LUZ)) / 2; s += `<path d="M${pol(a, 48.500)}L${pol(a + m * p, 42)}L${pol(a + m * p, 34)}L${pol(a, 34)}Z" fill="${tomL(t, claro, escuro)}"/>`; } } return s;
}, FOLHO = (() => { let d = ""; for (let i = 0; i < DENTES * 2; i++) d += `${i ? "L" : "M"}${pol((i / (DENTES * 2)) * Math.PI * 2, i % 2 ? 42 : 48.500)}`; return d + "Z"; })(), FACE = saia("#FFFFFF", "#7C7F92"), DENTRO = saia("#A9A6BA", "#3E3850"), COROA = "M31 62 V41 L41 50 L50 34 L59 50 L69 41 V62 Z";
export function rolha(lado, dama) {
  const id = "k" + ++n, marca = dama ? `<path d="${COROA}" fill="#FFB90F" stroke="#1B1026" stroke-width="4.500" stroke-linejoin="round" paint-order="stroke"/>` : "";
  const corpo = (dy, cima) => `<g transform="translate(0 ${dy})"><path d="${FOLHO}" fill="#1B1026" stroke="#1B1026" stroke-width="3" stroke-linejoin="round"/>${lado ? DENTRO : FACE}${!cima ? "" : lado ? `<circle cx="50" cy="50" r="36.500" fill="#241A33"/><circle cx="50" cy="51" r="29.500" fill="#E9A24B"/><path d="M50 21.500a29.500 29.500 0 0 1 29.500 29.500h-4a25.500 25.500 0 0 0 -25.500 -25.500a25.500 25.500 0 0 0 -25.500 25.500h-4a29.500 29.500 0 0 1 29.500 -29.500Z" fill="#B96F22"/>${dama ? "" : [[41, 44, 2.4], [57, 41, 1.8], [62, 55, 2.6], [48, 58, 2], [38, 57, 1.6], [53, 67, 2.2], [50, 49, 1.5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#A85F1B"/>`).join("")}`
    : `<circle cx="50" cy="50" r="37" fill="#5E6072"/><circle cx="50" cy="50" r="35.500" fill="#F7F8FC"/><clipPath id="${id}"><circle cx="50" cy="51" r="31.500"/></clipPath><g clip-path="url(#${id})"><rect x="15" y="15" width="70" height="72" fill="#A9ACBC"/><path d="M10 52L62 0H84L10 74Z" fill="#D3D6E1"/><path d="M10 82L92 0V10L20 82Z" fill="#C2C5D3"/><path d="M44 92L92 44V62L62 92Z" fill="#8F92A5"/></g>`}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><ellipse cx="51" cy="${dama ? 57 : 55}" rx="46" ry="45" fill="#1B1026" opacity=".28"/>${dama ? `<g transform="translate(5 5.500) scale(.9)">${corpo(5)}${corpo(-5, true)}<g transform="translate(0 -4)">${marca}</g></g>` : corpo(0, true)}</svg>`;
}
// Botões: as peças do 4 em linha. Rosa com quatro furos de um lado, madrepérola com dois do outro.
export function botaoPeca(lado, cosido) {
  const c = lado ? { b: "#FBF4EC", e: "#A99BB5", r: "#DCCFE0", l: "#FFFFFF", f: "#5B4A6B", t: "#E0317A" } : { b: "#FF6FA5", e: "#B92563", r: "#D93F80", l: "#FFC1D8", f: "#7A1040", t: "#FFFCF6" }, F = lado ? [[39, 50], [61, 50]] : [[41, 41], [59, 41], [41, 59], [59, 59]];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" fill="${c.e}"/><circle cx="50" cy="48" r="46" fill="${c.b}"/>${lado ? `<path d="M12 62A40 40 0 0 0 70 83L63 74A31 31 0 0 1 22 58Z" fill="#CFEBDF"/><path d="M88 34A40 40 0 0 0 58 8.500L56 18A31 31 0 0 1 78 38Z" fill="#FFD3E2"/>` : ""}<circle cx="50" cy="48.500" r="33.500" fill="none" stroke="${c.r}" stroke-width="4"/><path d="M15.500 40 A36.500 36.500 0 0 1 40 14.500" fill="none" stroke="${c.l}" stroke-width="5" stroke-linecap="round"/>${F.map(([x, y]) => `<circle cx="${x}" cy="${y - 1.5}" r="6.200" fill="${c.f}"/>`).join("")}${cosido ? `<path d="${lado ? "M39 48.500H61" : "M41 39.500L59 57.500M59 39.500L41 57.500"}" stroke="${c.t}" stroke-width="5" stroke-linecap="round"/>` : ""}</svg>`;
}
