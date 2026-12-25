// Damas com rolhas. Um lado joga com a rolha de face, o outro com ela virada, a mostrar a cortiça.
import * as R from "../regras/damas.js"; import { rolha } from "./pecas.js"; import { Oito } from "./duelo.js"; import { No, espera, depois, vibra, lim } from "./mola.js"; import { html, $, tel, diz } from "./nucleo.js"; import { NOME } from "./gente.js";
const MIN = 8 * 60 * 1000;
export class Damas extends Oito {
  constructor(o) { super("damas", o); }
  get ergue() { return 1.34; }
  escolhas() { return { lados: { t: "As tuas rolhas", a: "De face", b: "Viradas" }, peca: (l) => rolha(l) }; }
  modulo(w, t) { const r = t * .27; return `<path class="v" d="M${-w / 2} ${t * .38}L0 ${-t * .38}L${w / 2} ${t * .38}Z"/><circle class="a" cy="${t * .1}" r="${r * .52}"/>`; }
  poeMesa({ ja, tab, passos } = {}) {
    this.limpa(); this.vira = this.eu_ === 1; this.espelho = !this.casa.tras; this.poeTab({ ja, clara: "var(--cor-damas-clara)", escura: "var(--cor-damas-escura)", rotulo: "Tabuleiro de damas" }); this.e = R.novo(tab ? R.tabuleiro(...tab) : null, this.casa); if (tab?.vez) this.e.vez = tab.vez;
    for (const m of passos || []) this.e = R.joga(this.e, m); this.e.b.forEach((t, i) => t !== "." && this.novaPeca(i, this.arte(t), t, { ja, atraso: 170 + (i % 8) * 20 + (i >> 3 > 3 ? 7 - (i >> 3) : i >> 3) * 60 }));
    this.cap = [0, 1].map((k) => { const e = html(`<div class="ganhas ${k ? "" : "meu"}" aria-label="Rolhas ganhas"></div>`); this.infoEl.append(e); return e; }); this.ganhei = [0, 0]; for (const k of [0, 1]) this.ganhei[k] = passos ? 12 - this.e.b.filter((p) => R.lado(p) === (k ? this.eu_ : 1 - this.eu_)).length : 0; this.poeCap(); this.fixa = false; this.ligado = false; this.conta_(MIN); if (this.melhor3) this.marcaPts(); this.riscos(); depois(ja ? 0 : 560, () => { if (!this.morta) { this.ligado = true; this.passa(); } });
  }
  arte(t) { return rolha(R.lado(t), R.dama(t)); } k(s) { return s === this.eu_ ? 0 : 1; }
  poeCap() { const g = this.g, x = g.vezX; [0, 1].forEach((k) => { Object.assign(this.cap[k].style, { left: x + "px", width: g.W - 12 - x + "px", top: (k ? g.ay - (g.baixo ? 9 : 14) - 30 : g.vezY + g.vezH + (g.baixo ? 4 : 8)) + "px" }); const s = k ? this.eu_ : 1 - this.eu_, n = this.ganhei[k]; if (+this.cap[k].dataset.n !== n) { this.cap[k].dataset.n = n; this.cap[k].innerHTML = Array.from({ length: n }, () => `<i>${rolha(s)}</i>`).join(""); this.cap[k].style.setProperty("--j", n > 7 ? "-15px" : "-9px"); } }); }
  // Lances agrupados pelo salto seguinte: come-se um de cada vez, e quem começa a comer tem de acabar
  destinos(i) { if (this.quem) return []; this.cam ||= [i]; const c = this.cam, l = R.possiveis(this.e).filter((m) => c.every((x, j) => m.path[j] === x)), v = new Map(); for (const m of l) { const a = m.path[c.length]; if (a !== undefined && !v.has(a)) v.set(a, { a, cap: m.taken.length > 0, come: m.taken[c.length - 1] }); } return [...v.values()]; }
  pega(i) { if (!this.fixa) this.cam = [i]; return super.pega(i); }
  podeMexer(p) { return this.ligado && !this.fim && !this.sopro_ && !this.quem && R.lado(p.t) === this.eu_ && (!this.fixa || p.id === this.selId); }
  leCasa(i) { const t = this.e.b[i]; return `${R.casa(this.espelho ? i ^ 7 : i)}${t !== "." ? `, ${R.dama(t) ? "dama" : "rolha"} ${R.lado(t) === this.eu_ ? "tua" : "do outro"}` : ""}`; }
  presa() { return this.obriga.length ? "Tens de comer com outra" : "Essa não tem saída"; } naoVai() { return this.obriga.length ? this.tem : "Para aí não dá"; }
  get obriga() { return this.e.casa.sopro ? [] : R.possiveis(this.e).filter((m) => m.taken.length).map((m) => m.path[0]); }
  get tem() { const n = R.possiveis(this.e)[0]?.taken.length; return n > 1 ? `Tens de comer ${n}` : "Tens de comer"; } // todos os caminhos obrigatórios comem o mesmo
  riscos() {
    const u = this.e.ult; let h = ""; if (u && !this.aSaltar) { h += this.quad(u.path[0], "ult") + this.quad(u.path.at(-1), "ult") + `<path class="cose" d="M${u.path.map((i) => this.cen(i).join(" ")).join("L")}"/>`; } if (this.cur !== undefined && document.activeElement === this.toq) h += this.quad(this.cur, "cur");
    if (!this.quem && this.ligado && this.sel < 0 && !this.fim) for (const i of new Set(this.obriga)) { const [x, y] = this.cen(i); h += `<circle class="come" cx="${x}" cy="${y}" r="47"/>`; } if (this.sopro_) for (const i of this.e.sopraveis) { const [x, y] = this.cen(i); h += `<circle class="come" cx="${x}" cy="${y}" r="47"/>`; }
    if (this.sel >= 0) { h += this.quad(this.sel, "sel"); for (const m of this.pos) { const [x, y] = this.cen(m.a); h += `<circle class="pod" cx="${x}" cy="${y}" r="${m.cap ? 24 : 15}"/>`; } if (this.alvo >= 0) h += this.quad(this.alvo, "alv"); } this.marca.innerHTML = h;
  }
  texto() { const k = this.k(this.e.vez), n = NOME[this.gente[1]]; if (k) return `${n} está a pensar`; if (this.e.casa.sopro) return R.possiveis(this.e).some((m) => m.taken.length) ? "Podes comer" : "É a tua vez"; return this.obriga.length ? this.tem : "É a tua vez"; }
  passa() { const k = this.k(this.e.vez); this.quem = this.quem ?? k; this.aVez(k, this.texto()); this.cam = null; this.riscos(); const s = this.e.sopraveis.length && !k; this.acoes(s ? [{ id: "sopra", t: "Soprar", f: () => this.soprar() }] : []); if (k) { if (this.e.sopraveis.length && this.r() < .85) depois(700, () => this.sopraEle(), true); else this.outro(); } }
  /* ---------- um salto de cada vez ---------- */
  async tenta(m) {
    const p = this.p.get(this.selId), c = this.cam, de = c.at(-1); c.push(m.a); this.preso = true; p.mao = false; this.alvo = -1; await this.salta(p, m.a, m.come); if (this.morta) return; this.preso = false; const l = R.possiveis(this.e).filter((x) => c.every((v, j) => x.path[j] === v)), pronto = l.find((x) => x.path.length === c.length);
    if (pronto) return this.assenta(c); this.fixa = true; this.sel = m.a; this.pos = this.destinos(c[0]); this.riscos(); if (this.pos.length === 1) return this.tenta(this.pos[0]); this.frase("Continua a comer", true); p.no.vai({ e: 1.16 }, { k: 520, z: .55 });
  }
  async salta(p, a, come) { const s = this.xy(a); p.el.style.zIndex = 5; p.no.vai({ ...s, e: 1.26, r: 0 }, { k: 520, z: .84 }); if (come !== undefined) { const q = this.p.get(this.q[come]); depois(70, () => { q.no.vai({ e: .82, r: 26 }, { k: 420, z: .6 }); q.el.classList.add("comida"); vibra([6, 20, 9]); }); } else vibra(6); await espera(come === undefined ? 110 : 165); p.no.vai({ e: 1 }, { k: 520, z: .6 }); }
  async assenta(path) { // a jogada inteira está feita: as comidas saem e, no fundo, cai outra rolha em cima
    const s = this.e.vez, k = this.k(s), id = this.q[path[0]], p = this.p.get(id); this.solta_(); this.fixa = false; this.cam = null; this.e = R.joga(this.e, path); const u = this.e.ult; this.q[path[0]] = null; this.q[path.at(-1)] = id; p.i = path.at(-1); p.t = this.e.b[p.i]; p.el.style.zIndex = 1; u.taken.forEach((i, n) => { const q = this.p.get(this.q[i]); this.q[i] = null; this.leva(q, k, n); });
    diz(`${k ? NOME[this.gente[1]] : "Tu"}: ${path.map(R.casa).join(", ")}${u.taken.length ? `, comeu ${u.taken.length}` : ""}`); if (u.taken.length > 1 && !this.e.coroa) this.gritoEm(...Object.values(this.xy(p.i)), `Comeu ${u.taken.length}!`); if (this.e.coroa) await this.coroa(p); this.riscos(); if (this.morta) return; if (this.e.fim) return this.termina(this.e.fim); this.passa();
  }
  leva(q, k, n) { const r = tel.rect(this.cap[k]), x = r.x + 14 + Math.min(this.ganhei[k] + n, 11) * 15; q.el.style.zIndex = 6; q.no.vai({ x, y: r.cy, e: .6, r: 360 }, { k: 150, z: .9, atraso: 60 + n * 60, fim: () => { q.no.tira(); this.p.delete(q.id); this.ganhei[k]++; this.poeCap(); } }); }
  async coroa(p) { const s = this.xy(p.i), { C } = this.g, e = html(`<div class="peca" style="width:${C}px;height:${C}px;margin:${-C / 2}px 0 0 ${-C / 2}px;z-index:7">${rolha(R.lado(p.t))}</div>`), no = new No(e, { x: s.x, y: s.y - C * 2.2, e: 1.5, r: -40, o: 0 }); this.maoEl.append(e); no.vai({ y: s.y - 3, e: 1, r: 0, o: 1 }, { k: 300, z: .7 }); await espera(260); p.el.innerHTML = this.arte(p.t); no.tira(); p.no.m.e.s = 6; p.no.vai({ e: 1 }, { k: 480, z: .45 }); vibra([10, 40, 20]); this.gritoEm(s.x, s.y, "Dama!"); await espera(240); }
  /* ---------- soprar: quem podia comer e não comeu perde a rolha ---------- */
  soprar() { if (this.e.sopraveis.length === 1) return this.sopra_1(this.e.sopraveis[0]); this.sopro_ = true; this.frase("Qual sopras?", true); this.solta_(); this.riscos(); }
  toqueVazio(i) { if (this.sopro_ && this.e.sopraveis.includes(i)) return this.sopra_1(i); if (this.sopro_) { this.sopro_ = false; this.frase(this.texto(), true); this.riscos(); } }
  sopra_1(i) { this.sopro_ = false; const q = this.p.get(this.q[i]), s = this.k(this.e.vez), de = this.xy(i); this.e = R.sopra(this.e, i); this.q[i] = null; q.el.style.zIndex = 8; this.grito(s, "Fffff!"); q.no.vai({ x: de.x + (de.x > this.g.cx ? 1 : -1) * this.g.W * .8, y: de.y - 60, r: 540, e: 1.2 }, { k: 60, z: 1, fim: () => { q.no.tira(); this.p.delete(q.id); } }); vibra([4, 20, 4, 20, 12]); if (this.e.fim) return this.termina(this.e.fim); this.passa(); }
  async sopraEle() { if (this.morta || this.fim || !this.e.sopraveis.length) return; const l = this.e.sopraveis; this.sopra_1(l[Math.floor(this.r() * l.length)]); }
  async outro() {
    const e = this.e; await espera(420 + this.r() * 800, true); if (this.morta || this.fim || e !== this.e) return; let m = R.pensa(e, { r: this.r, fundo: 3 }); if (e.casa.sopro && m?.taken.length && this.r() < .3) { const c = R.possiveis(e).filter((x) => !x.taken.length); if (c.length) m = c[Math.floor(this.r() * c.length)]; } if (!m) return; const p = this.p.get(this.q[m.path[0]]); this.aSaltar = true; this.riscos();
    for (let i = 1; i < m.path.length; i++) { await this.salta(p, m.path[i], m.taken[i - 1]); if (this.morta || this.fim) return; } this.aSaltar = false; this.assenta(m.path);
  }
  esgotou(k) { this.termina({ quem: k ? this.eu_ : 1 - this.eu_, porque: "tempo" }); }
  maisMenu(b) { if (this.fim || !this.ligado) return; this.linha_(b, "bandeira", "Desistir", (e) => { if (!e.dataset.ok) { e.dataset.ok = 1; e.lastChild.textContent = "Desistir mesmo?"; vibra(6); return; } this.fechaSobre(); this.termina({ quem: 1 - this.eu_, porque: "desistiu" }); }, ""); }
  fimDe(k) { const l = [...this.p.values()].filter((p) => R.lado(p.t) === (k ? 1 - this.eu_ : this.eu_)); return l[0] ? this.xy(l[0].i) : { x: this.g.cx, y: this.g.cy }; }
  remede() { this.mede(); if (this.fm) { this.poeForma(); return this.fiaForma(); } this.poe(); this.fia(); this.lug.forEach((l, k) => { l.p = this.ponto(k); l.no.ja({ x: l.p.x, y: l.p.y }); }); if (!this.tab) return; this.poeNoSitio(); this.poeCap(); for (const p of this.p.values()) p.no.ja(this.xy(p.i)); this.riscos(); }
  async termina(f) {
    if (this.fim) return; this.fim = f; this.ligado = false; this.solta_(); this.riscos(); this.semVez(); this.acoes(); this.frase(""); this.aSerio = false; await espera(700, true); if (this.morta) return; const g = f.quem === null ? null : this.k(f.quem), n = NOME[this.gente[1]], m = { "comeu tudo": "Não sobrou nenhuma", "sem lances": "Ficou sem saída", "20 lances sem comer": "Vinte lances sem ninguém comer", "final empatado": "Este final já ninguém ganha", "posição repetida": "Três vezes a mesma posição", tempo: "Acabou o tempo", desistiu: "Desistência" }[f.porque];
    this.fecha_({ ganhou: g, porque: m, texto: g === null ? `Damas: empate` : `Damas: ${g ? n + " ganhou" : "ganhei eu"}` });
  }
}
