// Contas de cor em OKLab: misturar, medir contraste e afinar até se ler. Sem dependências, para passar tal e qual para a app.
export const rgba = (c) => { const h = /^#([0-9a-f]{6})$/i.exec(c); if (h) { const n = parseInt(h[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]; } const v = /^rgba?\(([^)]+)\)$/.exec(c); if (!v) throw new Error("cor " + c); const p = v[1].split(",").map(Number); return [p[0], p[1], p[2], p[3] ?? 1]; };
const lin = (v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), gama = (v) => Math.round(255 * Math.min(1, Math.max(0, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)));
export const hex = ([r, g, b]) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
export function lab(c) { const [r, g, b] = rgba(c).map((v, i) => (i < 3 ? lin(v) : v)), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; }
export function deLab([L, a, b]) { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return hex([4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(gama)); }
export const mistura = (a, b, t) => { const x = lab(a), y = lab(b); return deLab(x.map((v, i) => v + (y[i] - v) * t)); };
export const comLuz = (c, f) => { const [L, a, b] = lab(c); return deLab([f(L), a, b]); };
const lum = (c) => { const [r, g, b] = rgba(c).map(lin); return .2126 * r + .7152 * g + .0722 * b; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
export const sobrepoe = (cima, baixo) => { const [r, g, b, a] = rgba(cima), d = rgba(baixo); return hex([r, g, b].map((v, i) => v * a + d[i] * (1 - a))); };
// Mexe na luz de uma cor, o mínimo possível, até a outra se ler em cima dela. O matiz fica.
export function afina(cor, contra, alvo) { if (contraste(cor, contra) >= alvo) return cor; const p = lum(contra) > .18 ? -.01 : .01; let c = cor; for (let i = 0; i < 90 && contraste(c, contra) < alvo; i++) c = comLuz(c, (L) => Math.min(1, Math.max(0, L + p))); return c; }
