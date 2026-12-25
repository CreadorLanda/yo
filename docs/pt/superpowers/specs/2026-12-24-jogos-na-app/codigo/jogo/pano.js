// O pano: barra tecida em anel, medalhão ao centro e franja. Desenho próprio, feito de triângulos e losangos.
export const PANOS = {
  maka: { fundo: "#FFB90F", tom: "#F0A000", escuro: "#1B1026", a: "#FF3D73", b: "#0FAE62", c: "#FFFCF6", texto: "#1B1026", suave: "#5A4300" },
  sueca: { fundo: "#7A1238", tom: "#8B1A46", escuro: "#5E0A29", a: "#FFB90F", b: "#F0386B", c: "#FFFCF6", texto: "#FFFCF6", suave: "#F3BFD0" },
  xadrez: { fundo: "#A93F22", tom: "#B94D2E", escuro: "#87290F", a: "#FFB90F", b: "#1B1026", c: "#FFFCF6", texto: "#FFFCF6", suave: "#FFD3BF" },
  verdade: { fundo: "#067A44", tom: "#0E8B51", escuro: "#045530", a: "#FFB90F", b: "#5FD69A", c: "#FFFCF6", texto: "#FFFCF6", suave: "#BDEBD3" },
  damas: { fundo: "#0B4F5C", tom: "#12707A", escuro: "#083B45", a: "#FFB90F", b: "#FF7A59", c: "#CDEBDD", texto: "#FFFCF6", suave: "#BFE3E0" },
  quatro: { fundo: "#1B3FA8", tom: "#2950C4", escuro: "#142F80", a: "#FF6FA5", b: "#FFB90F", c: "#FFFCF6", texto: "#FFFCF6", suave: "#C9D6FF" },
};
// Uma fiada de dentes ao longo de um lado, com número inteiro de módulos para os cantos baterem certo.
export function fita(w, h, k, alvo = 15) {
  const n = Math.max(2, Math.round(w / alvo)), m = w / n; let s = `<rect width="${w}" height="${h}" fill="${k.escuro}"/>`;
  const y1 = h * .12, y2 = h * .88, ym = h / 2;
  for (let i = 0; i < n; i++) { const x = i * m; s += `<path d="M${x.toFixed(2)} ${y1.toFixed(2)} H${(x + m).toFixed(2)} L${(x + m / 2).toFixed(2)} ${(ym - h * .03).toFixed(2)} Z" fill="${k.a}"/><path d="M${x.toFixed(2)} ${y2.toFixed(2)} H${(x + m).toFixed(2)} L${(x + m / 2).toFixed(2)} ${(ym + h * .03).toFixed(2)} Z" fill="${k.a}"/>`; }
  for (let i = 0; i <= n; i++) { const x = i * m, l = m * .3, q = h * .2; s += `<path d="M${x.toFixed(2)} ${(ym - q).toFixed(2)} L${(x + l).toFixed(2)} ${ym} L${x.toFixed(2)} ${(ym + q).toFixed(2)} L${(x - l).toFixed(2)} ${ym} Z" fill="${i % 2 ? k.b : k.c}"/>`; }
  return s;
}
export function anel(x, y, w, h, t, k) {
  const canto = (cx, cy) => `<g transform="translate(${cx} ${cy})"><rect width="${t}" height="${t}" fill="${k.b}"/><path d="M${t / 2} ${t * .12} L${t * .88} ${t / 2} L${t / 2} ${t * .88} L${t * .12} ${t / 2} Z" fill="${k.a}"/><path d="M${t / 2} ${t * .32} L${t * .68} ${t / 2} L${t / 2} ${t * .68} L${t * .32} ${t / 2} Z" fill="${k.escuro}"/></g>`;
  const L = w - 2 * t, A = h - 2 * t;
  return `<g transform="translate(${x + t} ${y})">${fita(L, t, k)}</g><g transform="translate(${x + t} ${y + h - t})">${fita(L, t, k)}</g><g transform="translate(${x + t} ${y + t}) rotate(90)">${fita(A, t, k)}</g><g transform="translate(${x + w} ${y + t}) rotate(90)">${fita(A, t, k)}</g>${canto(x, y)}${canto(x + w - t, y)}${canto(x, y + h - t)}${canto(x + w - t, y + h - t)}`;
}
// A mesma fiada como imagem de fundo, para o topo dos retalhos
export const barra = (k) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 13" width="120" height="13">${fita(120, 13, k, 12)}</svg>`)}")`;
