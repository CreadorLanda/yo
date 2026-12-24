// Antes de um jogo a dois: contra quem, de que lado, com que regras. Tudo em cima do pano, que depois encolhe até ser o tabuleiro.
import { html, $, app, foca } from "./nucleo.js"; import { retrato, NOME } from "./gente.js"; import { espera, vibra } from "./mola.js"; import { icone } from "./icones.js";
const campo = (i, t, c) => `<fieldset style="--i:${i}"><legend>${t}</legend>${c}</fieldset>`;
export function escolhe(m, { quem, veem, lados, peca, tempos, tempo }) {
  const c = m.j.casa || [], com = (q) => `Desafiar ${NOME[q]}`; let i = 0;
  const f = html(`<form class="forma">${quem ? campo(i++, "Contra quem", `<div class="quem">${quem.map((q, k) => `<label><input type="radio" name="q" value="${q}" ${k ? "" : "checked"}><span class="cara">${retrato(q)}</span><b>${NOME[q]}</b></label>`).join("")}</div>${veem && quem.length > 1 ? `<p class="veem">Quem não joga fica a ver</p>` : ""}`) : ""}
    ${campo(i++, lados.t, `<div class="lados">${[["0", lados.a], ["?", "À sorte"], ["1", lados.b]].map(([v, t]) => `<label><input type="radio" name="l" value="${v}" ${v === "?" ? "checked" : ""}><span class="casa ${v === "?" ? "cm" : v === "0" ? "ce" : "cc"}">${v === "?" ? `<span class="meio-w">${peca(0)}</span><span class="meio-b">${peca(1)}</span>` : peca(+v)}</span><b>${t}</b></label>`).join("")}</div>`)}
    ${tempos ? campo(i++, "Tempo para cada um", `<div class="tempos">${tempos.map(([t, n], k) => `<label><input type="radio" name="t" value="${k}" ${k === tempo ? "checked" : ""}><b>${t}</b>${n ? `<small>${n}</small>` : ""}</label>`).join("")}</div>`) : ""}
    ${c.length ? campo(i++, "Regras desta mesa", `<div class="g">${c.map((r) => `<button type="button" class="regra" role="switch" aria-checked="${!!m.casa[r.id]}" data-r="${r.id}"><b>${r.t}</b><span>${r.d}</span><i>${icone("certo", 16, 3.2)}</i></button>`).join("")}</div>`) : ""}
    <button class="grande" type="submit" style="--i:${i}">${com(m.gente[1])}</button></form>`);
  f.addEventListener("change", (e) => { vibra(5); if (e.target.name === "q") $(".grande", f).textContent = com(e.target.value); }); f.addEventListener("click", (e) => { const r = e.target.closest(".regra"); if (!r) return; const v = (m.casa[r.dataset.r] = !m.casa[r.dataset.r]); r.setAttribute("aria-checked", String(v)); ((app.casa ||= {})[m.jogo] ||= {})[r.dataset.r] = v; vibra(6); });
  const pronto = new Promise((r) => f.addEventListener("submit", async (e) => { // à sorte: a peça roda como uma moeda antes de parar
    e.preventDefault(); if (f.inert) return; f.inert = true; const d = new FormData(f), l = d.get("l"), lado = l === "?" ? (m.r() < .5 ? 0 : 1) : +l; vibra(8); if (l === "?") { const k = $(".cm", f); k.style.setProperty("--fim", lado ? "900deg" : "720deg"); k.classList.add("roda"); await espera(560, true); k.classList.add(lado ? "so-b" : "so-w"); await espera(420, true); }
    r({ quem: d.get("q"), lado, tempo: +d.get("t"), cara: d.get("q") && $(`input[value="${d.get("q")}"] ~ .cara`, f) }); }));
  return { f, pronto, foca: () => foca($("input", f)) };
}
