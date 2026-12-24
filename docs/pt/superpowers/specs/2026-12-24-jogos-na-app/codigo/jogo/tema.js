// Veste o protótipo com um tema da app: escreve as variáveis de cor para claro e para escuro.
import { deriva, TEMAS } from "./tema-cores.js"; import { JOGOS } from "./jogos.js"; export { TEMAS };
const folha = document.createElement("style"), css = (v) => Object.entries(v).map(([k, x]) => `--${k}:${x}`).join(";"); document.head.append(folha);
export let atual = null; export function veste(id = "official-default", modo) { const t = TEMAS.find((x) => x.id === id) || TEMAS[0]; atual = t; const r = document.documentElement; folha.textContent = `:root{${css(deriva(t, false, modo))}}[data-tema="escuro"]{${css(deriva(t, true, modo))}}`; r.toggleAttribute("data-liquido", !!t.liquido); return t; }
for (const [k, j] of Object.entries(JOGOS)) { j.c = `var(--pano-${k})`; }
