// Experimentar os temas da app sem sair do sítio. Só existe no protótipo: na app o tema escolhe-se nas definições.
import { $, html, tel, raiz, foca, app } from "./nucleo.js"; import { veste, TEMAS } from "./tema.js"; import { icone } from "./icones.js";
let aberta = null, id = TEMAS[0].id;
export function fechaTemas() { aberta?.remove(); aberta = null; }
export function abreTemas(volta) {
  fechaTemas(); const esc = () => raiz.dataset.tema === "escuro", bola = (t) => { const c = t[esc() ? "escuro" : "claro"]; return `<i style="background:${c[2]};box-shadow:inset 0 0 0 1px ${c[5].startsWith("#") ? c[5] : "#8884"}"><i style="background:${c[0]}"></i></i>`; };
  const f = (aberta = html(`<div class="temas-f"><div class="veu"></div><div class="tf" role="dialog" aria-label="Experimentar temas"><div class="tf-c"><h2>Temas da app</h2><button type="button" class="tf-m"></button></div><div class="tf-g" role="radiogroup" aria-label="Tema"></div></div></div>`)), g = $(".tf-g", f), m = $(".tf-m", f);
  const pinta = () => { m.innerHTML = `${esc() ? "Escuro" : "Claro"}`; m.setAttribute("aria-label", `Modo ${esc() ? "escuro" : "claro"}. Mudar`); g.innerHTML = TEMAS.map((t) => `<button type="button" role="radio" aria-checked="${t.id === id}" data-t="${t.id}">${bola(t)}<span>${t.nome.replace("ZwoSocial ", "Zwo ")}</span></button>`).join(""); };
  pinta(); m.addEventListener("click", () => { raiz.dataset.tema = esc() ? "claro" : "escuro"; pinta(); cor(); }); g.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; id = b.dataset.t; veste(id); for (const x of g.children) x.setAttribute("aria-checked", String(x === b)); cor(); });
  $(".veu", f).addEventListener("click", () => { fechaTemas(); foca(volta); }); f.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); fechaTemas(); foca(volta); } }); tel.el.append(f); foca($("[aria-checked=true]", g));
}
const cor = () => { $("meta[name=theme-color]").content = getComputedStyle(raiz).getPropertyValue("--cor-fundo").trim(); };
