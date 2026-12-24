// Jogos a dois: a cara do outro cosida em cima do pano, a tua em baixo, e o pano à medida do tabuleiro.
import { html, $, tel, app, algarismos, diz } from "./nucleo.js"; import { Mesa } from "./mesa.js"; import { escolhe } from "./escolhe.js"; import { cartao } from "./cartao.js"; import { No, Grupo, arrasta, lim, vibra, depois, espera, reduz } from "./mola.js"; import { NOME } from "./gente.js"; import { sorteio } from "../regras/sorte.js"; import { acaba } from "./fim.js";
const PONTOS = 34;
export class Duelo extends Mesa {
  constructor(jogo, { fixo, origem, semente, por, ja, veem, lado } = {}) {
    super({ jogo, gente: ["tu", fixo || por || app.chamada?.gente[1] || "kiluanji"], origem }); Object.assign(this, { fixo, r: semente ? sorteio(semente) : Math.random, eu_: lado ?? 0, veem, pts: [0, 0], ronda: 0 }); this.infoEl = html(`<div class="camada info"></div>`); this.lugaresEl.after(this.infoEl); if (!ja) this.forma();
  }
  get cols() { return 8; } get lins() { return 8; } get tira() { return 0; } get melhor3() { return !!this.casa.tres; }
  /* ---------- medidas: primeiro o pano das escolhas, depois o do tabuleiro ---------- */
  mede() {
    const { W, H, st, sb } = tel, baixo = H < 700, topo = 8 + st, dh = baixo ? 46 : 52, dY = H - Math.max(sb, baixo ? 10 : 14) - dh, alto = topo + 44, tira = this.tira ? this.tira + (baixo ? 2 : 6) : 0;
    if (this.fase !== "jogo") { const t = 18, ax = Math.round(W * .036), aw = W - 2 * ax, max = dY - 14 - alto - 11, ah = Math.min(max, (this.altoF || 420) + 2 * t), ay = alto + 11 + (max - ah) * .34; this.g = { W, H, baixo, topo, dh, dY, t, ax, ay, aw, ah, lw: 78, lh: 92, cw: 90, ch: 136, maoY: dY - 80, vezY: dY - 60, vezH: 44, vezX: 14 }; return this.meio(); }
    const t = baixo ? 10 : 14, s = 0, C = Math.min((W - (baixo ? 8 : 10) - 2 * t) / this.cols, (dY - alto - tira - 2 * t - 170) / this.lins), L = C * this.cols, A = C * this.lins, aw = L + 2 * t, ah = A + 2 * t, ax = (W - aw) / 2, lh = Math.round(lim((dY - alto - tira - ah - (baixo ? 16 : 40)) / 2, 62, baixo ? 104 : this.tira ? 116 : 126)), lw = Math.round(lh / 1.18), sobra = dY - alto - tira - ah - 2 * lh, yA = alto + (baixo ? Math.min(4, sobra * .25) : sobra * .36), ay = yA + lh - s, yB = ay + ah - s, vezY = ay + ah + (baixo ? 11 : 13);
    this.g = { W, H, baixo, topo, dh, dY, t, s, C, L, A, bx: ax + t, by: ay + t, ax, ay, aw, ah, lw, lh, yA, yB, yT: Math.min(yB + lh + 10 + sobra * .3, dY - this.tira - (baixo ? 1 : 6)), cw: 96, ch: 146, maoY: yB + lh / 2, vezY, vezH: baixo ? 30 : 40, vezX: 14 + lw + 20 }; this.meio();
  }
  get cresce() { return 1.02; }
  ponto(k) { const g = this.g; return { x: 15 + g.lw / 2, y: (k ? g.yA : g.yB) + g.lh / 2, lado: "a", e: 1 }; }
  /* ---------- escolher e começar ---------- */
  forma() {
    const quem = this.fixo ? null : app.chamada ? app.chamada.gente.slice(1) : ["kiluanji", "yara", "nelo", "tchissola"]; if (quem) quem.sort((a, b) => (b === this.gente[1]) - (a === this.gente[1])); D_(this).toggle("so-eu", !app.chamada); this.fm = escolhe(this, { quem, veem: quem && (app.chamada || this.veem), ...this.escolhas() }); this.sobreEl.append(this.fm.f); this.poeForma(); this.poeForma(); this.fiaForma();
  }
  poeForma() { const g = this.g; Object.assign(this.fm.f.style, { left: g.ax + g.t + "px", width: g.aw - 2 * g.t + "px" }); this.altoF = this.fm.f.offsetHeight; this.mede(); this.poe(); this.fm.f.style.top = this.g.ay + this.g.t + "px"; }
  fiaForma() { this.tece({ modulo: (...a) => this.modulo(...a) }); }
  async comeca(o = {}) {
    if (o.ja) { this.fase = "jogo"; this.mede(); this.poe(); this.fia(); this.senta(0, { ja: true }); this.senta(1, { ja: true }); this.aSerio = true; return this.poeMesa({ ...o, ja: true }); }
    this.fm.foca(); const d = await this.fm.pronto; if (this.morta) return; if (d.quem) this.gente[1] = d.quem; this.eu_ = d.lado; this.escolhido?.(d); const g = this.g, antes = { x: g.ax, y: g.ay, w: g.aw, h: g.ah }, c = d.cara && tel.rect(d.cara), f = this.fm.f; this.fm = null;
    f.classList.add("sai"); setTimeout(() => f.remove(), 200); this.fase = "jogo"; this.mede(); this.poe(); D_(this).remove("so-eu"); D_(this).add("larga", "troca"); const outro = NOME[this.gente[1]], desafio = !app.chamada; this.estica(antes, { k: 210, z: .88 }); this.fia(); this.senta(0, { atraso: 60 }); this.senta(1, c ? { de: { x: c.cx, y: c.cy, e: c.w / this.g.lw } } : {}); if (desafio) { this.frase(`À espera de ${outro}`); this.cartao = cartao("tu", this.jogo, ["tu"], 2, () => this.volta()); } await espera(330); D_(this).remove("troca", "larga");
    if (desafio) { await espera(640, true); if (this.morta) return; this.cartao.senta(this.gente[1]); this.grito(1, "Bora!"); await espera(220, true); } if (this.morta) return; this.aSerio = true; this.poeMesa(o);
  }
  fia() { const g = this.g; this.tece({ modulo: (...a) => this.modulo(...a), nx: this.cols * 2, ny: this.lins * 2 }); this.tecidoEl.querySelector(".miolo").style.opacity = 0; }
  limpa() { D_(this).remove("acabou"); this.acabou = false; for (const e of [this.pilhaEl, this.maoEl, this.vooEl, this.sobreEl, this.infoEl, this.gritosEl]) e.textContent = ""; for (const e of [this.maoEl, this.pilhaEl]) { e.style.opacity = e.style.transition = ""; e.inert = false; } this.acoes(); this.fim = null; }
  /* ---------- a vez: os pontos à volta da cara são o tempo que te resta ---------- */
  fios(k) { const r = this.resta?.[k], T = this.total; return T ? Math.max(0, Math.ceil(PONTOS * r / T)) : PONTOS; }
  aVez(k, texto) { this.vez(k, { texto, de: this.quem ?? k, sentido: k ? 1 : -1, fios: this.fios(k) }); }
  conta_(total) { // relógio de cada um, que só anda na sua vez
    clearInterval(this.tq); this.total = total; this.resta = [total, total]; if (!total) return; let t0 = performance.now(), antes = -1; this.tq = setInterval(() => { const t = performance.now(), d = t - t0; t0 = t; if (this.morta) return clearInterval(this.tq); if (!this.ligado || this.fim || document.hidden) return; const k = this.quem; this.resta[k] -= d; this.pintaRel?.(k); const n = this.fios(k), l = this.lug[k]; if (l && n !== l.fs && !this.aCoser) { l.fs = n; this.linha(l, n); l.el.classList.toggle("pouco", n < PONTOS / 5); } if (this.resta[k] <= 0) this.esgotou(k); }, 100); }
  aoSair() { clearInterval(this.tq); }
  gritoEm(x, y, t, o = {}) { const W = this.g.W, e = html(`<b class="grito"></b>`); e.textContent = t; this.gritosEl.append(e); const l = 34 + t.length * 8.5, n = new No(e, { x: lim(x, l, W - l), y, e: .2, r: 8 }); n.vai({ y: y - this.g.C * .95, e: 1, r: -5 }, { k: 420, z: .5 }); depois(o.dura || 900, () => n.vai({ e: .7, o: 0 }, { k: 260, z: 1, fim: () => n.tira() }), true); }
  /* ---------- fim ---------- */
  fimG() { const g = this.g; this.lug[0].no.vai({ x: g.W - 15 - g.lw / 2, y: g.yA + g.lh / 2, e: 1 }, { k: 200, z: .84 }); const w = Math.min(150, g.ah * .36, g.baixo ? 120 : 150); return { w, y: g.by + (g.baixo ? 6 : 10) + w * .76, duelo: true }; }
  volta_() { this.lug[0].no.vai({ ...(({ x, y }) => ({ x, y }))(this.ponto(0)), e: 1 }, { k: 220, z: .84 }); }
  marcaPts() { this.lug.forEach((l, k) => { $(".soma", l.el)?.remove(); if (this.melhor3) { const b = html(`<b class="soma ${this.pts[k] > this.pts[1 - k] ? "g" : ""} ${k ? "dele" : ""}" aria-label="${this.pts[k]} ${this.pts[k] === 1 ? "jogo ganho" : "jogos ganhos"}">${algarismos(this.pts[k])}</b>`); l.el.append(b); } }); }
  // Uma partida, ou à melhor de três: começa quem perdeu a anterior
  fecha_({ ganhou, porque, texto, rever }) {
    const p = ganhou === null ? null : ganhou, tres = this.melhor3; if (p !== null) this.pts[p]++; if (tres) this.marcaPts(); const acabou = !tres || Math.max(...this.pts) >= 2, eu = p === 0, n = NOME[this.gente[1]], [a, b] = this.pts;
    acaba(this, { quem: p ?? 0, com: p === null ? 1 : undefined, frase: p === null ? "Empate" : tres && acabou ? (eu ? "Partida tua!" : `Partida de ${n}`) : undefined, sub: tres ? `${porque}. Vai ${a} a ${b}` : porque, texto, rever, outra: { t: tres && !acabou ? "Jogo seguinte" : "Outra partida", f: () => { if (acabou) this.pts = [0, 0]; this.repete(p); } } });
  }
  repete(perdeu) { this.ronda++; this.volta_(); if (this.melhor3) this.marcaPts(); if (perdeu !== null && perdeu !== undefined) this.eu_ = perdeu === 0 ? 1 : 0; else this.eu_ = 1 - this.eu_; this.aSerio = true; this.quem = undefined; this.poeMesa({}); } // quem perdeu fica com o lado que abre
}
const D_ = (m) => m.dentro.classList;

// Tabuleiro de 8 × 8, com peças que se tocam ou se arrastam. Serve o Xadrez e as Damas.
export class Oito extends Duelo {
  // Em que quadrado se vê cada casa: tu ficas sempre em baixo, e nas damas em que só se come para a frente o tabuleiro está ao espelho, com o canto escuro à direita
  vis(i) { let c = i & 7, l = i >> 3; if (this.vira) { c = 7 - c; l = 7 - l; } return l * 8 + (this.espelho ? 7 - c : c); }
  xy(i) { const { bx, by, C } = this.g, v = this.vis(i); return { x: bx + ((v & 7) + .5) * C, y: by + ((v >> 3) + .5) * C }; }
  casaEm(x, y) { const { bx, by, C } = this.g, c = Math.floor((x - bx) / C), l = Math.floor((y - by) / C); return c < 0 || c > 7 || l < 0 || l > 7 ? -1 : this.vis(l * 8 + c); }
  cen(i) { const v = this.vis(i); return [((v & 7) + .5) * 100, ((v >> 3) + .5) * 100]; }
  quad(i, cl) { const [x, y] = this.cen(i); return `<rect class="${cl}" x="${x - 50}" y="${y - 50}" width="100" height="100"/>`; }
  poeTab({ ja, clara, escura, coord, rotulo }) {
    const { bx, by, L } = this.g, cx = `left:${bx}px;top:${by}px;width:${L}px;height:${L}px`, casas = Array.from({ length: 64 }, (_, v) => { const i = this.vis(v), c = v % 8, l = v >> 3, e = ((i % 8) + (i >> 3)) % 2; return `<i style="background:${e ? escura : clara};--n:${l + c * .35}">${coord && !c ? `<u class="n">${8 - (i >> 3)}</u>` : ""}${coord && l === 7 ? `<u class="l">${"abcdefgh"[i % 8]}</u>` : ""}</i>`; }).join("");
    this.tab = html(`<div class="tab ${ja ? "" : "entra"}" style="${cx}" aria-hidden="true">${casas}</div>`); this.marca = html(`<svg class="marcas" viewBox="0 0 800 800" style="${cx}" aria-hidden="true"></svg>`); this.pilhaEl.append(this.tab, this.marca); this.toq = html(`<div class="toq" tabindex="0" role="application" aria-label="${rotulo}. Setas para andar, Enter para escolher" style="${cx}"></div>`); this.maoEl.append(this.toq); this.p = new Map(); this.q = Array(64).fill(null); this.sel = -1; this.pos = []; this.alvo = -1; this.gesto();
  }
  novaPeca(i, svg, t, { ja, atraso = 0 } = {}) { const { C } = this.g, s = this.xy(i), id = (this.nid = (this.nid || 0) + 1), el = html(`<div class="peca" style="width:${C}px;height:${C}px;margin:${-C / 2}px 0 0 ${-C / 2}px">${svg}</div>`), no = new No(el, { ...s }), p = { id, el, no, t, i }; this.maoEl.insertBefore(el, this.toq); this.p.set(id, p); this.q[i] = id; if (!ja && !reduz) { no.ja({ y: s.y - 46, o: 0, e: 1.25 }); no.vai({ y: s.y, o: 1, e: 1 }, { k: 300, z: .66, atraso }); } return p; }
  solta_() { if (this.sel >= 0) { const p = this.p.get(this.selId); if (p && !p.mao) p.no.vai({ e: 1 }, { k: 400, z: .7 }); } this.sel = -1; this.selId = null; this.pos = []; this.alvo = -1; }
  pega(i) { const id = this.q[i], p = id && this.p.get(id); if (!p || !this.podeMexer(p, i)) return null; this.solta_(); this.sel = i; this.selId = id; this.pos = this.destinos(i); p.no.vai({ e: 1.16 }, { k: 520, z: .55 }); this.riscos(); vibra(4); return p; }
  gesto() {
    const T = this.toq; arrasta(T, { semClique: true, inicio: (g) => { const [x, y] = tel.local(g), i = this.casaEm(x, y); if (this.promo || this.preso) return false; g.i = i; g.antes = this.sel; if (this.sel >= 0 && this.pos.some((m) => m.a === i)) return; if (this.fixa) return; g.p = this.pega(i); },
      move: (g) => { if (!g.p) return; const C = this.g.C, [x, y] = tel.local(g), p = g.p; if (!p.mao) { p.mao = true; p.el.style.zIndex = 9; g.ox = p.no.get("x") - x; g.oy = p.no.get("y") - y; p.no.vai({ e: this.ergue }, { k: 420, z: .7 }); } g.ox *= .82; g.oy += (-C * .78 - g.oy) * .2; p.no.ja({ x: x + g.ox, y: y + g.oy }); const v = g.l[0], b = g.l.at(-1); p.no.vai({ r: lim((b[1] - v[1]) / Math.max(8, b[0] - v[0]) * 8, -14, 14) }, { k: 300, z: .7 }); const c = this.casaEm(x, y), a = this.pos.some((m) => m.a === c) ? c : -1; if (a !== this.alvo) { this.alvo = a; this.riscos(); if (a >= 0) vibra(3); } },
      fim: (g) => { const p = g.p; if (!p) return; p.mao = false; p.el.style.zIndex = 3; const a = this.alvo, m = !g.cancelado && this.pos.find((q) => q.a === a); if (m) return this.tenta(m); const s = this.xy(this.sel >= 0 ? this.sel : p.i); p.no.vai({ ...s, e: 1.16, r: 0 }, { k: 300, z: .74 }); this.alvo = -1; this.riscos(); }, toque: (g) => this.carrega(g.i, g.antes === g.i) });
    T.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key]; if (d) { e.preventDefault(); const c = this.cur === undefined ? 60 : this.vis(this.cur), n = c + d, v = n >= 0 && n < 64 && (Math.abs(d) === 8 || n >> 3 === c >> 3) ? n : c; this.cur = this.vis(v); diz(this.leCasa(this.cur)); this.riscos(); } if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const c = this.cur; if (c === undefined) return; if (!(this.sel >= 0 && this.pos.some((m) => m.a === c))) this.pega(c); else this.carrega(c); } });
  }
  get ergue() { return 1.62; }
  carrega(i, repetido) { if (this.sel < 0) return this.toqueVazio?.(i); const m = this.pos.find((q) => q.a === i); if (m) return this.tenta(m); if (this.fixa) return this.sopra_("Continua a comer"); if (repetido || this.q[i] !== this.selId) { const minha = this.q[i] && this.podeMexer(this.p.get(this.q[i]), i); if (repetido || !minha) { this.solta_(); this.riscos(); if (!minha && !this.quem) this.sopra_(this.naoVai(i)); } } if (this.sel >= 0 && !this.pos.length && !this.quem) this.sopra_(this.presa(this.sel)); }
  naoVai() { return "Para aí não dá"; }
  poeNoSitio(ja) { const { bx, by, L, C } = this.g; for (const e of [this.tab, this.marca, this.toq]) Object.assign(e.style, { left: bx + "px", top: by + "px", width: L + "px", height: L + "px" }); for (const p of this.p.values()) p.el.style.cssText += `;width:${C}px;height:${C}px;margin:${-C / 2}px 0 0 ${-C / 2}px`; }
}
