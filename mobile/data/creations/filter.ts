import { isPath, isRaw, readWords, type Raw, type Words } from '@/data/creations/model';

/**
 * The recipe of a filter, `filter.json` (docs/tech/creators.md, section 9): what
 * is done to a picture, step by step, and what the person can change of it.
 * Somebody else wrote it, so every number is measured and a step that is not
 * understood spoils the whole recipe: without it the picture would be another
 * one. Pure; what each step draws is in `data/lens`.
 */
export const FILTER_FORMAT = 'zwo.filter';

export const STEPS_MOST = 8;
export const CONTROLS_MOST = 8;
export const IMAGES_MOST = 4;
export const VALUES_MOST = 16;
/** Of the text of one shader. */
export const SHADER_MOST = 16 * 1024;
/** Of a side of a picture. */
export const PICTURE_MOST = 2048;
/** Of all its pictures together, each counted once. A phone keeps every one of them open. */
export const POINTS_MOST = 16_000_000;
const TEXT_MOST = 64 * 1024;
const NAME_MOST = 40;
const NUMBER_MOST = 1e6;
/** A colour matrix that multiplies by more than this is a mistake. */
const MATRIX_MOST = 255;

/** What every shader is given, so no value and no picture may have these names. */
export const GIVEN = ['image', 'size', 'time', 'seed', 'touch'] as const;

export const FITS = ['cover', 'contain', 'fill'] as const;
export type Fit = (typeof FITS)[number];
export const BLENDS = ['over', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'add'] as const;
export type Blend = (typeof BLENDS)[number];

/** A number, up to four of them, or whatever the person has a control at. */
export type Value = number | readonly number[] | { control: string };

/** `amount`: how much of the step there is over what came before it, from 0 to 1. */
export type Step =
  | { kind: 'matrix'; matrix: readonly number[]; amount: Value }
  | { kind: 'lut'; lut: string; amount: Value }
  | { kind: 'shader'; shader: string; images: Readonly<Record<string, string>>; values: Readonly<Record<string, Value>>; linear: boolean }
  | { kind: 'picture'; picture: string; fit: Fit; blend: Blend; amount: Value };

export type Control = { id: string; name: Words; min: number; max: number; start: number };

export type Filter = { steps: Step[]; controls: Control[]; thumbnail?: string };

export type WrongKind =
  | 'text' | 'format' | 'steps' | 'step' | 'matrix' | 'lut' | 'shader' | 'picture' | 'fit' | 'blend' | 'linear'
  | 'images' | 'image-name' | 'values' | 'value' | 'controls' | 'control' | 'missing' | 'thumbnail';
/** `at`: where in the file, by keys and places in lists. */
export type Wrong = { what: WrongKind; at: readonly (string | number)[]; name?: string };

type Says = (what: WrongKind, at: readonly (string | number)[], name?: string) => null;

/** Two underlines together are kept for the language of the graphics card. */
const WORD = /^(?!.*__)[A-Za-z_][A-Za-z0-9_]{0,31}$/;
const isGiven = (name: string) => (GIVEN as readonly string[]).includes(name);
const isNumber = (v: unknown, most = NUMBER_MOST): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= most;
const has = (raw: Raw, key: string) => raw[key] !== undefined && raw[key] !== null;

function readControls(raw: unknown, wrong: Says): Control[] {
  const controls: Control[] = [];
  if (raw === undefined || raw === null) return controls;
  if (!Array.isArray(raw) || raw.length > CONTROLS_MOST) {
    wrong('controls', ['controls']);
    return controls;
  }
  for (const [i, c] of raw.entries()) {
    const name = isRaw(c) ? readWords(c.name, NAME_MOST) : null;
    const fits =
      isRaw(c) && name && typeof c.id === 'string' && WORD.test(c.id) && !isGiven(c.id) && !controls.some((o) => o.id === c.id) &&
      isNumber(c.min) && isNumber(c.max) && isNumber(c.start) && c.min < c.max && c.start >= c.min && c.start <= c.max;
    if (!fits) wrong('control', ['controls', i]);
    else controls.push({ id: c.id as string, name, min: c.min as number, max: c.max as number, start: c.start as number });
  }
  return controls;
}

/** The ids that were written, right or not: a step that uses one is not to blame for what is wrong with it. */
const idsOf = (raw: unknown): string[] => (Array.isArray(raw) ? raw.slice(0, 64).flatMap((c) => (isRaw(c) && typeof c.id === 'string' ? [c.id] : [])) : []);

function readValue(raw: unknown, ids: readonly string[]): Value | null {
  if (isNumber(raw)) return raw;
  if (Array.isArray(raw)) return raw.length >= 1 && raw.length <= 4 && raw.every((v) => isNumber(v)) ? (raw as number[]) : null;
  const id = typeof raw === 'string' && raw.startsWith('$') ? raw.slice(1) : null;
  return id !== null && ids.includes(id) ? { control: id } : null;
}

type Around = { ids: readonly string[]; inside: (path: string) => boolean; wrong: Says };

function readValues(raw: unknown, at: readonly (string | number)[], { ids, wrong }: Around): Record<string, Value> | null {
  if (raw === undefined || raw === null) return {};
  if (!isRaw(raw) || Object.keys(raw).length > VALUES_MOST) return wrong('values', at);
  const values: Record<string, Value> = {};
  let whole = true;
  for (const [name, v] of Object.entries(raw)) {
    const value = WORD.test(name) && !isGiven(name) ? readValue(v, ids) : null;
    if (value === null) {
      wrong('value', [...at, name], name);
      whole = false;
    } else values[name] = value;
  }
  return whole ? values : null;
}

/** The one thing that can be said of a step that is not a shader: how much of it there is. */
function readAmount(raw: unknown, at: readonly (string | number)[], around: Around): Value | null {
  const values = readValues(raw, at, around);
  if (!values) return null;
  const strange = Object.keys(values).find((name) => name !== 'amount');
  if (strange !== undefined) return around.wrong('value', [...at, strange], strange);
  const { amount = 1 } = values;
  return Array.isArray(amount) ? around.wrong('value', [...at, 'amount'], 'amount') : amount;
}

function readImages(raw: unknown, at: readonly (string | number)[], { inside, wrong }: Around, taken: (name: string) => boolean): Record<string, string> | null {
  if (raw === undefined || raw === null) return {};
  if (!isRaw(raw) || Object.keys(raw).length > IMAGES_MOST) return wrong('images', at);
  const images: Record<string, string> = {};
  for (const [name, path] of Object.entries(raw)) {
    if (!WORD.test(name) || isGiven(name) || taken(name)) return wrong('image-name', [...at, name], name);
    if (!isPath(path)) return wrong('picture', [...at, name]);
    if (!inside(path)) return wrong('missing', [...at, name], path);
    images[name] = path;
  }
  return images;
}

function readStep(raw: unknown, i: number, around: Around): Step | null {
  const { inside, wrong } = around;
  const at = ['steps', i] as const;
  const kinds = isRaw(raw) ? (['matrix', 'lut', 'shader', 'picture'] as const).filter((k) => has(raw, k)) : [];
  if (!isRaw(raw) || kinds.length !== 1) return wrong('step', at);
  const [kind] = kinds;
  const file = (key: 'lut' | 'shader' | 'picture'): string | null => {
    const path = raw[key];
    if (!isPath(path) || (key === 'shader' && !path.endsWith('.sksl'))) return wrong(key, [...at, key]);
    return inside(path) ? path : wrong('missing', [...at, key], path);
  };

  if (kind === 'shader') {
    const shader = file('shader');
    const values = readValues(raw.with, [...at, 'with'], around);
    const images = readImages(raw.images, [...at, 'images'], around, (name) => !!values && Object.hasOwn(values, name));
    if (raw.linear !== undefined && typeof raw.linear !== 'boolean') return wrong('linear', [...at, 'linear']);
    return shader !== null && values && images ? { kind, shader, images, values, linear: raw.linear === true } : null;
  }
  const amount = readAmount(raw.with, [...at, 'with'], around);
  if (kind === 'matrix') {
    const m = raw.matrix;
    if (!Array.isArray(m) || m.length !== 20 || !m.every((v) => isNumber(v, MATRIX_MOST))) return wrong('matrix', [...at, 'matrix']);
    return amount === null ? null : { kind, matrix: m as number[], amount };
  }
  if (kind === 'lut') {
    const lut = file('lut');
    return lut === null || amount === null ? null : { kind, lut, amount };
  }
  const picture = file('picture');
  const { fit = 'cover', blend = 'over' } = raw;
  if (!FITS.includes(fit as Fit)) return wrong('fit', [...at, 'fit']);
  if (!BLENDS.includes(blend as Blend)) return wrong('blend', [...at, 'blend']);
  return picture === null || amount === null ? null : { kind, picture, fit: fit as Fit, blend: blend as Blend, amount };
}

/** All that is wrong with it, or the recipe. `inside`: whether the package has this file. */
export function lookAtFilter(text: string, inside: (path: string) => boolean): { filter: Filter; wrong: [] } | { filter: null; wrong: Wrong[] } {
  const list: Wrong[] = [];
  const wrong: Says = (what, at, name) => {
    list.push({ what, at, ...(name === undefined ? {} : { name }) });
    return null;
  };
  let raw: unknown = null;
  try {
    raw = text.length <= TEXT_MOST ? JSON.parse(text) : null;
  } catch {
    /* said below */
  }
  if (!isRaw(raw)) return { filter: null, wrong: [{ what: 'text', at: [] }] };
  if (raw.format !== FILTER_FORMAT || raw.version !== 1) return { filter: null, wrong: [{ what: 'format', at: raw.format === FILTER_FORMAT ? ['version'] : ['format'] }] };

  const controls = readControls(raw.controls, wrong);
  const around: Around = { ids: idsOf(raw.controls), inside, wrong };
  if (!Array.isArray(raw.steps) || raw.steps.length < 1 || raw.steps.length > STEPS_MOST) wrong('steps', ['steps']);
  const steps = (Array.isArray(raw.steps) ? raw.steps.slice(0, STEPS_MOST) : []).map((s, i) => readStep(s, i, around));
  if (has(raw, 'thumbnail') && !isPath(raw.thumbnail)) wrong('thumbnail', ['thumbnail']);
  else if (isPath(raw.thumbnail) && !inside(raw.thumbnail)) wrong('missing', ['thumbnail'], raw.thumbnail);
  if (list.length) return { filter: null, wrong: list };
  return {
    filter: { steps: steps as Step[], controls, ...(isPath(raw.thumbnail) ? { thumbnail: raw.thumbnail } : {}) },
    wrong: [],
  };
}

export const readFilter = (text: string, inside: (path: string) => boolean): Filter | null => lookAtFilter(text, inside).filter;

/** Every file that the recipe draws with, once each. */
export function filesOf(filter: Filter): { shaders: string[]; pictures: string[] } {
  const shaders = new Set<string>();
  const pictures = new Set<string>();
  for (const step of filter.steps) {
    if (step.kind === 'lut') pictures.add(step.lut);
    else if (step.kind === 'picture') pictures.add(step.picture);
    else if (step.kind === 'shader') {
      shaders.add(step.shader);
      Object.values(step.images).forEach((path) => pictures.add(path));
    }
  }
  return { shaders: [...shaders], pictures: [...pictures] };
}
