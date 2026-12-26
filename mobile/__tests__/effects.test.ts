import { expect, mock, test } from 'bun:test';
import CanvasKitInit from 'canvaskit-wasm';
import { readFileSync } from 'node:fs';

import type { EffectTake } from '../data/effect-decks';

const kit = await CanvasKitInit();
const { JsiSkApi } = require('../node_modules/@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia.js');
const types = require('../node_modules/@shopify/react-native-skia/lib/commonjs/skia/types/index.js');
const Skia = JsiSkApi(kit);

const VECTORS = 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons';
const glyphMap = JSON.parse(readFileSync(`${VECTORS}/glyphmaps/Ionicons.json`, 'utf8'));
const files = new Map<string, Uint8Array>();
let fontsBroken = false;

mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));
mock.module('@shopify/react-native-skia', () => ({
  ...types,
  Skia,
  loadData: async (path: string, make: (d: unknown) => unknown) => {
    if (fontsBroken) return null;
    return make(Skia.Data.fromBytes(new Uint8Array(readFileSync(path))));
  },
}));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: { glyphMap, font: { ionicons: `${VECTORS}/Fonts/Ionicons.ttf` } } }));
mock.module('@expo-google-fonts/inter/600SemiBold', () => ({ Inter_600SemiBold: 'node_modules/@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf' }));
mock.module('@expo-google-fonts/inter/700Bold', () => ({ Inter_700Bold: 'node_modules/@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf' }));
mock.module('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  File: class {
    uri: string;
    exists = false;
    constructor(dir: string, name: string) {
      this.uri = `${dir}/${name}`;
    }
    create() {}
    write(bytes: Uint8Array) {
      files.set(this.uri, bytes);
    }
  },
}));

const { default: pt } = await import('../i18n/locales/pt');
const { default: en } = await import('../i18n/locales/en');
const { EFFECT_DECKS, effectYear, rollEffect } = await import('../data/effect-decks');
const words = await import('../data/effect-words');
const { EFFECT_GRID, EFFECT_TALL, effectDurationMs, effectFrom, planEffect, sheetLayout, shownAt, trackAt } = await import('../data/effect-motion');
const { effectSheets, fitLine, fitWords } = await import('../data/effect-sheets');
const { effectRender } = await import('../data/effect-render');
const { REEL_SECONDS, offersEffect, offersFilter, shutterPlan } = await import('../data/camera-modes');

const say = (book: typeof pt | typeof en) => (key: string, options: Record<string, unknown> = {}) => {
  const text = key.split('.').reduce<unknown>((at, k) => (at as Record<string, unknown> | undefined)?.[k], book);
  if (typeof text !== 'string') throw new Error(`falta ${key}`);
  return text.replace(/\{\{(\w+)\}\}/g, (_, k) => String(options[k]));
};
const first = () => 0;
const last = (n: number) => n - 1;
const NOW = new Date(2026, 11, 26);

test('cada baralho dá uma resposta a cada pergunta, nas duas línguas', () => {
  for (const { id, questions } of EFFECT_DECKS) {
    for (const [book, locale] of [[pt, 'pt'], [en, 'en']] as const) {
      for (const pick of [first, last]) {
        const take = rollEffect(id, say(book), locale, NOW, pick);
        expect(take.id).toBe(id);
        expect(take.rows).toHaveLength(questions.length);
        for (const row of take.rows) expect(`${row.label}|${row.value}`).not.toMatch(/undefined|\{\{|\|$|^\|/);
      }
    }
  }
});

test('as respostas mudam de uma vez para a outra e ficam dentro do que se pergunta', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const { rows } = rollEffect('next_life', say(pt), 'pt');
    seen.add(rows.map((r) => r.value).join());
    const [, age, height, weight, , , , letter] = rows.map((r) => r.value);
    expect(parseInt(age, 10)).toBeGreaterThanOrEqual(18);
    expect(parseInt(age, 10)).toBeLessThanOrEqual(99);
    expect(parseInt(height, 10)).toBeGreaterThanOrEqual(140);
    expect(parseInt(height, 10)).toBeLessThanOrEqual(210);
    expect(parseInt(weight, 10)).toBeGreaterThanOrEqual(45);
    expect(parseInt(weight, 10)).toBeLessThanOrEqual(120);
    expect(letter).toMatch(/^[A-Z]$/);
  }
  expect(seen.size).toBeGreaterThan(50);
});

test('no fim do ano, o ano é o que vem', () => {
  expect(effectYear(new Date(2026, 9, 31))).toBe(2026);
  expect(effectYear(new Date(2026, 10, 1))).toBe(2027);
  expect(rollEffect('my_year', say(pt), 'pt', NOW).title).toBe('O meu ano de 2027');
});

test('cada palavra existe nas duas línguas e nenhuma se repete na sua lista', () => {
  for (const [name, list] of Object.entries(words)) {
    for (const side of [0, 1]) {
      const all = list.map((w) => w[side].trim());
      expect(all.every(Boolean), name).toBe(true);
      expect(new Set(all).size, name).toBe(all.length);
    }
  }
});

test('o servidor aceita os números de qualquer efeito, inteiro ou com o início cortado', () => {
  for (const { questions } of EFFECT_DECKS) {
    const whole = planEffect(questions.length);
    // Um efeito cabe num reel.
    expect(whole.durationMs).toBeLessThanOrEqual(REEL_SECONDS * 1000);
    for (const plan of [whole, effectFrom(whole, 7300)]) {
      // Os limites de `Effect.validate`, em server/internal/platform/videoprep/effect.go.
      const track = (keys: [number, number][], low: number, high: number) => {
        expect(keys.length).toBeGreaterThan(0);
        expect(keys.length).toBeLessThanOrEqual(64);
        keys.forEach(([at, v], i) => {
          expect(Number.isInteger(at)).toBe(true);
          expect(v).toBeGreaterThanOrEqual(low);
          expect(v).toBeLessThanOrEqual(high);
          if (i > 0) expect(at).toBeGreaterThan(keys[i - 1][0]);
        });
      };
      track(plan.zoom, 1, 3);
      track(plan.dim, 0, 1);
      expect(plan.layers.length).toBeLessThanOrEqual(24);
      for (const l of plan.layers) {
        track(l.y, -20, 20);
        expect(l.w * l.h).toBeLessThanOrEqual(12);
        expect(l.crop.x + l.crop.w).toBeLessThanOrEqual(1.0001);
        expect(l.crop.y + l.crop.h).toBeLessThanOrEqual(1.0001);
        expect(Math.min(l.crop.w, l.crop.h, l.w, l.h)).toBeGreaterThan(0);
        expect(Number.isInteger(l.from_ms)).toBe(true);
      }
      expect(JSON.stringify(plan).length).toBeLessThan(16_000);
    }
  }
});

test('cada pergunta pára no anel, a câmara aproxima-se, e só depois sai a resposta', () => {
  const n = 8;
  const plan = planEffect(n);
  const [line, ...rest] = plan.layers;
  const answers = rest.slice(0, n);
  const high = EFFECT_GRID.frame * EFFECT_TALL;
  for (let i = 0; i < n; i++) {
    const shows = answers[i].from_ms;
    const stop = (ms: number) => trackAt(line.y, ms) + (EFFECT_GRID.end + i * EFFECT_GRID.gap) / high;
    expect(stop(shows)).toBeCloseTo(EFFECT_GRID.ringAt, 3);
    expect(stop(shows + 1500)).toBeCloseTo(EFFECT_GRID.ringAt, 3);
    expect(trackAt(plan.zoom, shows + 200)).toBeCloseTo(1.45, 2);
    expect(trackAt(plan.dim, shows + 200)).toBeGreaterThan(0.4);
    // A resposta fica presa à sua pergunta para onde quer que a linha vá.
    for (const ms of [0, shows, shows + 2600, plan.durationMs]) {
      expect(trackAt(answers[i].y, ms) - trackAt(line.y, ms)).toBeCloseTo((EFFECT_GRID.end + i * EFFECT_GRID.gap - EFFECT_GRID.answerAbove) / high, 3);
    }
    expect(shownAt(answers[i], shows - 1)).toBe(0);
    expect(shownAt(answers[i], shows + 1000)).toBe(1);
  }
  // Entre duas perguntas vê-se tudo, claro e sem aproximar.
  const between = answers[1].from_ms - 900;
  expect(trackAt(plan.zoom, between)).toBe(1);
  expect(trackAt(plan.dim, between)).toBe(0);
  // No fim a linha já saiu e fica o cartão com tudo.
  const card = rest[rest.length - 1];
  const end = plan.durationMs;
  expect(shownAt(card, end)).toBe(1);
  for (const l of plan.layers.slice(0, -1)) expect(trackAt(l.y, card.from_ms + 500) + l.h).toBeLessThanOrEqual(0.001);
  expect(end - card.from_ms).toBeGreaterThan(2000);
});

test('o que se lê fica dentro do que um telemóvel alto mostra, mesmo aproximado', () => {
  // Um ecrã de 20:9 corta quase um quinto da largura de um vídeo 9:16.
  const seen = (9 / 20) / (9 / 16);
  const { focus, zoom, layers } = planEffect(8);
  const near = Math.max(...zoom.map(([, v]) => v));
  const onScreen = (x: number, z: number) => focus.x + (x - focus.x) * z;
  const edges = [(1 - seen) / 2, (1 + seen) / 2];
  const { line, ring, words: from, wordsEnd, frame } = EFFECT_GRID;
  for (const z of [1, near]) {
    expect(onScreen((line - ring) / frame, z)).toBeGreaterThanOrEqual(edges[0] - 0.015);
    expect(onScreen(from / frame, z)).toBeGreaterThan(edges[0]);
    expect(onScreen(wordsEnd / frame, z)).toBeLessThanOrEqual(edges[1]);
  }
  const card = layers[layers.length - 1];
  expect(card.x).toBeGreaterThan(edges[0]);
  expect(card.x + card.w).toBeLessThan(edges[1]);
});

test('um corte no início anda com o efeito para trás', () => {
  const whole = planEffect(6);
  const cut = effectFrom(whole, 5000);
  expect(cut.durationMs).toBe(whole.durationMs - 5000);
  for (const ms of [0, 700, 3333, 9000]) {
    expect(trackAt(cut.zoom, ms)).toBeCloseTo(trackAt(whole.zoom, ms + 5000), 9);
    cut.layers.forEach((l, i) => {
      expect(trackAt(l.y, ms)).toBeCloseTo(trackAt(whole.layers[i].y, ms + 5000), 9);
      expect(shownAt(l, ms)).toBeCloseTo(shownAt(whole.layers[i], ms + 5000), 9);
    });
  }
  expect(effectFrom(whole, 0)).toBe(whole);
});

test('as palavras cabem em duas linhas, tão grandes quanto podem', () => {
  const measure = (s: string, size: number) => s.length * size * 0.55;
  expect(fitWords('X', 260, measure)).toEqual({ size: 42, lines: ['X'] });
  const two = fitWords('Um milhão de visualizações', 260, measure);
  expect(two.lines).toHaveLength(2);
  expect(two.lines.join(' ')).toBe('Um milhão de visualizações');
  for (const l of two.lines) expect(measure(l, two.size)).toBeLessThanOrEqual(260);
  expect(fitWords('Otorrinolaringologista', 200, measure).lines[0]).toEndWith('…');
});

const inter = (weight: '600SemiBold' | '700Bold') => {
  const file = readFileSync(`node_modules/@expo-google-fonts/inter/${weight}/Inter_${weight}.ttf`);
  const face = Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(new Uint8Array(file)));
  const fonts = new Map<number, ReturnType<typeof Skia.Font>>();
  return (s: string, size: number): number => {
    const font = fonts.get(size) ?? Skia.Font(face, size);
    fonts.set(size, font);
    return font.getGlyphWidths(font.getGlyphIDs(s)).reduce((a: number, b: number) => a + b, 0);
  };
};

test('nenhuma pergunta nem resposta fica cortada, na linha ou no cartão', () => {
  const [bold, medium] = [inter('700Bold'), inter('600SemiBold')];
  const room = EFFECT_GRID.wordsEnd - EFFECT_GRID.words;
  const short: string[] = [];
  let seen = 0;
  for (const [side, book] of [pt, en].entries()) {
    for (const { questions } of EFFECT_DECKS) {
      for (const { label, answer } of questions) {
        // As medidas de `drawEffect`.
        const name = say(book)(`effects.q_${label}`);
        if (medium(name, 27) > room - 40 || medium(name, 25) > 210) short.push(name);
        for (const word of Array.isArray(answer) ? (answer as readonly (readonly [string, string])[]) : []) {
          seen++;
          if (fitWords(word[side], room - 36, bold).lines.join(' ') !== word[side]) short.push(word[side]);
          if (fitLine(word[side], EFFECT_GRID.cardWidth - 64 - medium(name, 25) - 24, bold).text !== word[side]) short.push(`${name}: ${word[side]}`);
        }
      }
    }
  }
  expect(seen).toBeGreaterThan(1200);
  expect(short).toEqual([]);
});

const life = (): EffectTake => rollEffect('next_life', say(pt), 'pt', NOW, first);
const pixels = (uri: string) => {
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(files.get(uri)!));
  const width = image.width();
  const data = image.readPixels() as Uint8Array;
  return { width, height: image.height(), at: (x: number, y: number) => [...data.slice((Math.round(y) * width + Math.round(x)) * 4, (Math.round(y) * width + Math.round(x)) * 4 + 4)] };
};

test('as folhas têm o tamanho e os sítios que o movimento diz, e o resto é transparente', async () => {
  const [line, parts] = (await effectSheets(life())).map(pixels);
  const at = sheetLayout(8);
  expect([line.width, line.height]).toEqual([Math.round(at.line.width * 1.5), Math.round(at.line.height * 1.5)]);
  expect([parts.width, parts.height]).toEqual([Math.round(at.parts.width * 1.5), Math.round(at.parts.height * 1.5)]);
  // As que os telemóveis conseguem mostrar inteiras.
  expect(Math.max(line.height, parts.height)).toBeLessThanOrEqual(4096);
  const x = (EFFECT_GRID.line - EFFECT_GRID.left) * 1.5;
  const between = (EFFECT_GRID.end + EFFECT_GRID.gap / 2) * 1.5;
  expect(line.at(x, between)).toEqual([255, 255, 255, 255]);
  expect(line.at(line.width - 4, between)[3]).toBe(0);
  // O anel é oco: vê-se por ele a pergunta que lá pára.
  const ring = (at.parts.ring + EFFECT_GRID.ringBox / 2) * 1.5;
  expect(parts.at((EFFECT_GRID.ringBox / 2) * 1.5, ring)[3]).toBe(0);
  expect(parts.at((EFFECT_GRID.ringBox / 2 + EFFECT_GRID.ring) * 1.5, ring)[3]).toBe(255);
  expect(parts.at(parts.width / 2, (at.parts.card + 20) * 1.5)[3]).toBeGreaterThan(190);
});

test('as folhas do mesmo efeito desenham-se uma vez, e uma falha não fica guardada', async () => {
  const take = life();
  expect(await effectSheets(take)).toBe(await effectSheets({ ...take }));
  expect(await effectSheets({ ...take, title: 'Outro' })).not.toEqual(await effectSheets(take));
});

test('o pedido ao servidor leva o vídeo, as duas folhas e o que foi cortado', async () => {
  const take = life();
  const made = await effectRender({ uri: 'file:///v.mp4', durationMs: 20_000, width: 1080, height: 1920 }, take, { fromMs: 4000 });
  expect([made.width, made.height, made.duration_ms, made.audio]).toEqual([720, 1280, 20_000, 0]);
  expect(made.items).toEqual([{ cx: 360, cy: 640, w: 720, h: 1280, rotation: 0, radius: 0, crop: { x: 0, y: 0, w: 1, h: 1 } }]);
  expect(made.sources.map((s) => s.kind)).toEqual(['video', 'sheet', 'sheet']);
  expect(made.effect?.zoom[0][0]).toBe(planEffect(8).zoom[0][0] - 4000);
  // O vídeo não dura mais do que o efeito, e com música fica sem som.
  const long = await effectRender({ uri: 'file:///v.mp4', durationMs: 90_000 }, take, { silent: true });
  expect(long.duration_ms).toBe(effectDurationMs(8));
  expect(long.audio).toBeUndefined();
  // De outra forma, enche o quadro e corta-se dos lados.
  const wide = await effectRender({ uri: 'file:///v.mp4', durationMs: 9000, width: 1920, height: 1080 }, take);
  expect(wide.items[0].crop.h).toBe(1);
  expect(wide.items[0].crop.x).toBeCloseTo((1 - wide.items[0].crop.w) / 2, 6);
});

test('o filtro que o vídeo ainda não tem vai nele, e nunca nas folhas do efeito', async () => {
  const wear = { id: 'zwo/filme', controls: [0.5], seed: 0.25 };
  const made = await effectRender({ uri: 'file:///v.mp4', durationMs: 20_000 }, life(), { wear });
  expect(made.sources.map((s) => s.wear)).toEqual([wear, undefined, undefined]);
  // Um vídeo que acabou a meio leva o efeito até onde foi.
  const cut = await effectRender({ uri: 'file:///v.mp4', durationMs: 7300 }, life(), { wear });
  expect([cut.duration_ms, cut.effect?.layers.length]).toEqual([7300, made.effect!.layers.length]);
});

test('com um efeito, o toque grava o tempo do efeito e o filtro continua a poder escolher-se', () => {
  expect(shutterPlan('story', 'camera', 23.5)).toEqual({ tap: 'record', hold: false, maxSeconds: 23.5, usesLens: true });
  expect(shutterPlan('reel', 'camera', 23.5).maxSeconds).toBe(23.5);
  for (const mode of ['story', 'reel'] as const) expect([offersEffect(mode), offersFilter(mode)]).toEqual([true, true]);
  // Onde não se grava um vídeo destes, não há efeitos, e nada muda.
  for (const [mode, tool] of [['post', 'camera'], ['live', 'camera'], ['story', 'voice'], ['story', 'boomerang'], ['story', 'text']] as const) {
    expect(offersEffect(mode, tool)).toBe(false);
    expect(shutterPlan(mode, tool, 23.5)).toEqual(shutterPlan(mode, tool));
  }
});

test('sem as letras não há efeito, e da vez seguinte tenta-se outra vez', async () => {
  // Outra cópia do módulo, sem as letras já lidas.
  const fresh = (await import(`../data/effect-sheets.ts?${'again'}`)) as typeof import('../data/effect-sheets');
  fontsBroken = true;
  await expect(fresh.effectSheets(life())).rejects.toThrow();
  fontsBroken = false;
  expect(await fresh.effectSheets(life())).toHaveLength(2);
});
