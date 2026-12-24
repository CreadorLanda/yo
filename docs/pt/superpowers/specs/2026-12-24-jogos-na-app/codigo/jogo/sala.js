// Sala de espera: as cadeiras vão-se ocupando, combinam-se as regras da casa, e só depois se dão as cartas.
import { html, $, app } from "./nucleo.js"; import { espera, vibra } from "./mola.js"; import { cartao } from "./cartao.js"; import { icone } from "./icones.js";
export function regrasDaCasa(m, top) { // interruptores com o nome e o efeito; ficam guardados para a próxima mesa
  const l = m.j.casa || []; if (!l.length) return null; const b = html(`<div class="regras-m" role="group" aria-label="Regras desta mesa" style="top:${top}px"><div class="g">${l.map((r, i) => `<button type="button" class="regra" role="switch" aria-checked="${!!m.casa[r.id]}" data-r="${r.id}" style="--i:${i}"><b>${r.t}</b><span>${r.d}</span><i>${icone("certo", 16, 3.2)}</i></button>`).join("")}</div></div>`);
  b.addEventListener("click", (e) => { const r = e.target.closest(".regra"); if (!r) return; const v = (m.casa[r.dataset.r] = !m.casa[r.dataset.r]); r.setAttribute("aria-checked", String(v)); ((app.casa ||= {})[m.jogo] ||= {})[r.dataset.r] = v; vibra(6); }); return b;
}
export async function sala(m, { entrar, seguida } = {}) {
  const g = m.g, vazios = [], ja = !!app.chamada; m.diz(""); if (seguida) m.dentro.classList.add("troca");
  for (let k = 0; k < m.n; k++) { if (seguida) m.senta(k, { de: seguida[m.gente[k]] }); else if (!k) m.senta(0, { atraso: 160 }); else if (entrar) m.senta(k, { atraso: 200 + 60 * k }); else vazios[k] = m.vazio(k); }
  const c = html(`<div class="centro no-pano" style="top:${g.ay + g.ah * (m.lados ? .69 : .64)}px"><b class="palavra"></b><p></p></div>`), t = $(".palavra", c), s = $("p", c), some = () => { m.frase(""); for (const e of [c, regras]) if (e) { e.style.transition = "opacity .16s"; e.style.opacity = 0; e.inert = true; setTimeout(() => e.remove(), 170); } }; let regras = null; m.sobreEl.append(c);
  if (entrar) { t.textContent = "Entraste"; s.textContent = "Estão todos à mesa"; await espera(1250, true); if (!m.morta) some(); return; }
  regras = regrasDaCasa(m, g.maoY - g.ch / 2 - 2); if (regras) { m.sobreEl.append(regras); m.frase("Regras desta mesa"); }
  let falta = seguida ? 0 : m.n - 1; const conta = () => { t.textContent = falta ? `Falta${falta === 1 ? "" : "m"} ${falta}` : "Estão todos"; s.textContent = falta ? (ja ? "A chamada vem toda para a mesa" : "O convite já está no grupo") : "Escolhe as regras e dá as cartas"; }; conta(); if (!ja) m.cartao = cartao("tu", m.jogo, seguida ? m.gente : ["tu"], m.n, () => m.volta());
  for (let k = 1; falta && k < m.n; k++) { await espera(ja ? 70 : k === 1 ? 760 : 460, true); if (m.morta) return; const de = m.origem?.[m.gente[k]]; vazios[k].remove(); m.senta(k, de ? { de } : {}); m.cartao?.senta(m.gente[k]); falta--; conta(); vibra(4); if (!ja && k === 1) m.grito(k, "Estou dentro"); }
  if (!seguida) await espera(200, true); if (m.morta) return; await new Promise((r) => c.append(m.botao("Dar cartas", r))); vibra(8); some();
}
