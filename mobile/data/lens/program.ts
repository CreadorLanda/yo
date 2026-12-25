import type { Blend, Filter, Fit, Step, Value } from '@/data/creations/filter';
import { scan, type Scan } from '@/data/lens/sksl';

/**
 * A recipe made ready to be drawn (docs/tech/creators.md, section 9). It is made
 * once, here, and drawn by three: CanvasKit in a browser, React Native Skia for
 * a photo, and our own module for whatever moves. Each does the same with it,
 * which is what makes the picture the same in all of them. Pure.
 *
 * A program is a list of stages. A stage is one shader, whose `image` is all
 * that came before it. The matrix, the table of colours and the picture of a
 * recipe are shaders too, written below, so that whoever draws knows one thing
 * only.
 */

/** Where the number of a uniform comes from, each time something is drawn. */
export type Source =
  | { from: 'size' | 'time' | 'seed' | 'touch' }
  /** The size of one of its pictures. */
  | { from: 'picture'; picture: number }
  | { from: 'control'; control: number }
  | { from: 'numbers'; numbers: readonly number[] };

export type Look =
  /** What came before this stage. */
  | { name: string; of: 'image' }
  /** A picture, laid over the whole frame (`fit`), or in its own points and repeated (without it). */
  | { name: string; of: 'picture'; picture: number; fit?: Fit; table?: true };

export type Stage = {
  sksl: string;
  uniforms: { name: string; size: number; source: Source }[];
  looks: Look[];
  /**
   * It looks around the point it draws, so what came before has to be drawn to a
   * picture first. The others are joined, and cost the card one pass.
   */
  around: boolean;
};

export type Program = {
  stages: Stage[];
  /** The files of its pictures, by the number the stages know them by. */
  pictures: string[];
  /** What the controls are at when nobody has touched them. */
  starts: number[];
  /** It changes by itself as time goes by. */
  moves: boolean;
  /** It answers to a finger. */
  touches: boolean;
};

/** A card may have no more than sixteen pictures in one pass. */
const PICTURES_MOST = 12;

/** What every shader may ask for without anybody giving it, and how many numbers each is. */
const GIVEN = new Map([['size', 2], ['time', 1], ['seed', 1], ['touch', 2]]);

const MATRIX = `
uniform shader image;
uniform float4 toRed;
uniform float4 toGreen;
uniform float4 toBlue;
uniform float4 toAlpha;
uniform float4 plus;
uniform float amount;
half4 main(float2 at) {
  half4 was = image.eval(at);
  float4 c = float4(was.a > 0.0 ? float3(was.rgb) / float(was.a) : float3(0.0), was.a);
  c = saturate(float4(dot(toRed, c), dot(toGreen, c), dot(toBlue, c), dot(toAlpha, c)) + plus);
  return mix(was, half4(half3(c.rgb * c.a), half(c.a)), half(saturate(amount)));
}`;

/** The table is 64 squares of 64 in a square, or a row of N squares of N. Red goes across, green down, blue from square to square. */
const LUT = `
uniform shader image;
uniform shader table;
uniform float2 tableSize;
uniform float amount;
half4 main(float2 at) {
  half4 was = image.eval(at);
  float n = tableSize.x == tableSize.y ? 64.0 : tableSize.y;
  float across = floor(tableSize.x / n + 0.5);
  float3 c = saturate(was.a > 0.0 ? float3(was.rgb) / float(was.a) : float3(0.0)) * (n - 1.0);
  float low = floor(c.b);
  float high = min(low + 1.0, n - 1.0);
  float2 inside = c.rg + 0.5;
  half3 a = table.eval(float2(low - across * floor(low / across), floor(low / across)) * n + inside).rgb;
  half3 b = table.eval(float2(high - across * floor(high / across), floor(high / across)) * n + inside).rgb;
  return mix(was, half4(mix(a, b, half(c.b - low)) * was.a, was.a), half(saturate(amount)));
}`;

const BLENDED: Record<Blend, string> = {
  over: 'o + u * (1.0 - o.a)',
  multiply: 'o * (1.0 - u.a) + u * (1.0 - o.a) + o * u',
  screen: 'o + u - o * u',
  overlay: 'half4(o.rgb * (1.0 - u.a) + u.rgb * (1.0 - o.a) + mix(2.0 * o.rgb * u.rgb, half3(o.a * u.a) - 2.0 * (half3(u.a) - u.rgb) * (half3(o.a) - o.rgb), step(half3(u.a), 2.0 * u.rgb)), o.a + u.a * (1.0 - o.a))',
  darken: 'half4(min(o.rgb * u.a, u.rgb * o.a) + o.rgb * (1.0 - u.a) + u.rgb * (1.0 - o.a), o.a + u.a * (1.0 - o.a))',
  lighten: 'half4(max(o.rgb * u.a, u.rgb * o.a) + o.rgb * (1.0 - u.a) + u.rgb * (1.0 - o.a), o.a + u.a * (1.0 - o.a))',
  add: 'min(o + u, half4(1.0))',
};

const picture = (blend: Blend) => `
uniform shader image;
uniform shader picture;
uniform float amount;
half4 main(float2 at) {
  half4 u = image.eval(at);
  half4 o = picture.eval(at) * half(saturate(amount));
  return ${BLENDED[blend]};
}`;

/** For a shader that wants light as it is and not as a screen writes it. */
const TO_LINEAR = `
uniform shader image;
half4 main(float2 at) {
  half4 was = image.eval(at);
  float3 c = was.a > 0.0 ? float3(was.rgb) / float(was.a) : float3(0.0);
  c = mix(c / 12.92, pow((c + 0.055) / 1.055, float3(2.4)), step(float3(0.04045), c));
  return half4(half3(c) * was.a, was.a);
}`;
const FROM_LINEAR = `
uniform shader image;
half4 main(float2 at) {
  half4 was = image.eval(at);
  float3 c = saturate(was.a > 0.0 ? float3(was.rgb) / float(was.a) : float3(0.0));
  c = mix(c * 12.92, 1.055 * pow(max(c, float3(0.0031308)), float3(1.0 / 2.4)) - 0.055, step(float3(0.0031308), c));
  return half4(half3(c) * was.a, was.a);
}`;

export type MadeWrong =
  | { what: 'asks'; step: number; name: string; line: number }
  /** A value or a picture that the recipe gives and the shader does not ask for. */
  | { what: 'unused'; step: number; name: string }
  /** The recipe gives two numbers where the shader wants three. */
  | { what: 'count'; step: number; name: string; wants: number };

/** What was written under that name, and not what every object has under it. */
const own = <T,>(of: Readonly<Record<string, T>>, name: string): T | undefined => (Object.hasOwn(of, name) ? of[name] : undefined);

type Making = { filter: Filter; textOf: (path: string) => string | null };

/**
 * The program of a recipe, or none when a shader and its recipe do not agree on
 * what one gives and the other takes. What is merely `unused` is said, and drawn
 * all the same.
 */
export function makeProgram({ filter, textOf }: Making): { program: Program | null; wrong: MadeWrong[] } {
  const pictures: string[] = [];
  const numberOf = (path: string) => {
    if (!pictures.includes(path)) pictures.push(path);
    return pictures.indexOf(path);
  };
  const wrong: MadeWrong[] = [];
  const stages: Stage[] = [];
  let moves = false;
  let touches = false;

  const sourceOf = (value: Value): Source =>
    typeof value === 'number'
      ? { from: 'numbers', numbers: [value] }
      : 'control' in value
        ? { from: 'control', control: filter.controls.findIndex((c) => c.id === value.control) }
        : { from: 'numbers', numbers: value };
  const amount = (value: Value) => ({ name: 'amount', size: 1, source: sourceOf(value) });
  const image: Look = { name: 'image', of: 'image' };
  const ours = (sksl: string, looks: Look[] = [], uniforms: Stage['uniforms'] = []): Stage => ({ sksl, uniforms, looks: [image, ...looks], around: false });

  filter.steps.forEach((step, i) => {
    if (step.kind === 'matrix') {
      const m = step.matrix;
      const row = (name: string, r: number) => ({ name, size: 4, source: { from: 'numbers', numbers: m.slice(r * 5, r * 5 + 4) } as const });
      stages.push(ours(MATRIX, [], [row('toRed', 0), row('toGreen', 1), row('toBlue', 2), row('toAlpha', 3), { name: 'plus', size: 4, source: { from: 'numbers', numbers: [m[4], m[9], m[14], m[19]] } }, amount(step.amount)]));
      return;
    }
    if (step.kind === 'lut') {
      const table = numberOf(step.lut);
      stages.push(ours(LUT, [{ name: 'table', of: 'picture', picture: table, table: true }], [{ name: 'tableSize', size: 2, source: { from: 'picture', picture: table } }, amount(step.amount)]));
      return;
    }
    if (step.kind === 'picture') {
      stages.push(ours(picture(step.blend), [{ name: 'picture', of: 'picture', picture: numberOf(step.picture), fit: step.fit }], [amount(step.amount)]));
      return;
    }
    const sksl = textOf(step.shader) ?? '';
    const seen = scan(sksl);
    moves ||= seen.uniforms.some((u) => u.name === 'time');
    touches ||= seen.uniforms.some((u) => u.name === 'touch');
    const stage = shaderStage(step, i, sksl, seen);
    if (!step.linear) stages.push(stage);
    // What is flattened is what a screen shows: light as it is would lose its shadows in eight bits.
    else stages.push({ ...ours(TO_LINEAR), around: stage.around }, { ...stage, around: false }, ours(FROM_LINEAR));
  });

  function shaderStage(step: Extract<Step, { kind: 'shader' }>, i: number, sksl: string, seen: Scan): Stage {
    const uniforms: Stage['uniforms'] = [];
    for (const u of seen.uniforms) {
      const given = GIVEN.get(u.name);
      const measured = u.name.endsWith('Size') ? own(step.images, u.name.slice(0, -4)) : undefined;
      const value = own(step.values, u.name);
      const source: Source | null =
        given !== undefined ? ({ from: u.name } as Source) : value !== undefined ? sourceOf(value) : measured !== undefined ? { from: 'picture', picture: numberOf(measured) } : null;
      const has = given ?? (value !== undefined ? (Array.isArray(value) ? value.length : 1) : 2);
      if (!source) wrong.push({ what: 'asks', step: i, name: u.name, line: u.line });
      else if (has !== u.size) wrong.push({ what: 'count', step: i, name: u.name, wants: u.size });
      else uniforms.push({ name: u.name, size: u.size, source });
    }
    const looks: Look[] = [];
    for (const c of seen.children) {
      if (c.name === 'image') looks.push(image);
      else if (own(step.images, c.name)) looks.push({ name: c.name, of: 'picture', picture: numberOf(step.images[c.name]) });
      else wrong.push({ what: 'asks', step: i, name: c.name, line: c.line });
    }
    for (const name of Object.keys(step.values)) if (!seen.uniforms.some((u) => u.name === name)) wrong.push({ what: 'unused', step: i, name });
    for (const name of Object.keys(step.images)) if (!seen.children.some((c) => c.name === name)) wrong.push({ what: 'unused', step: i, name });
    return { sksl, uniforms, looks, around: !seen.through && looks.some((l) => l.of === 'image') };
  }

  let joined = 0;
  for (const stage of stages) {
    const pictures = stage.looks.filter((l) => l.of === 'picture').length;
    joined = stage.around ? pictures : joined + pictures;
    if (joined > PICTURES_MOST) {
      stage.around = true;
      joined = pictures;
    }
  }
  if (wrong.some((w) => w.what !== 'unused')) return { program: null, wrong };
  return { program: { stages, pictures, starts: filter.controls.map((c) => c.start), moves, touches }, wrong };
}

/** Everything that is drawn at one moment depends on this and on nothing else. */
export type Moment = {
  /** Of the picture, in points: whatever a shader measures, it measures in these. */
  width: number;
  height: number;
  /** In seconds. In a photo it is 0. */
  time: number;
  /** From 0 to 1, one for each photo or video. */
  seed: number;
  /** From 0 to 1, across and down. Null while nobody touches. */
  touch: readonly [number, number] | null;
  controls: readonly number[];
};

/** Seconds go back to nothing after an hour, so that a card that counts in few bits goes on counting well. */
export const TIME_WRAPS = 3600;

export function numbersOf(source: Source, now: Moment, sizes: readonly { width: number; height: number }[]): readonly number[] {
  switch (source.from) {
    case 'size':
      return [now.width, now.height];
    case 'time':
      return [now.time % TIME_WRAPS];
    case 'seed':
      return [now.seed];
    case 'touch':
      return now.touch ?? [-1, -1];
    case 'picture':
      return [sizes[source.picture].width, sizes[source.picture].height];
    case 'control':
      return [now.controls[source.control] ?? 0];
    default:
      return source.numbers;
  }
}

/** Where a picture goes over a frame, as how much it grows and how far it moves. */
export function laid(fit: Fit, of: { width: number; height: number }, over: { width: number; height: number }): { sx: number; sy: number; x: number; y: number } {
  const [w, h] = [over.width / of.width, over.height / of.height];
  const [sx, sy] = fit === 'fill' ? [w, h] : fit === 'cover' ? [Math.max(w, h), Math.max(w, h)] : [Math.min(w, h), Math.min(w, h)];
  return { sx, sy, x: (over.width - of.width * sx) / 2, y: (over.height - of.height * sy) / 2 };
}

/**
 * The program as text, for our module (modules/zwo-lens/cpp/program.cpp reads
 * it). One thing on each line, and each shader after the number of its bytes.
 */
export function written(program: Program): string {
  const lines: string[] = [`zwo.lens 1 ${program.pictures.length} ${program.starts.length}`];
  const text = (n: number) => (Number.isInteger(n) ? String(n) : n.toPrecision(9));
  for (const { sksl, uniforms, looks, around } of program.stages) {
    lines.push(`stage ${around ? 'around' : 'through'}`);
    for (const { name, size, source } of uniforms) {
      const from = source.from === 'picture' ? `picture ${source.picture}` : source.from === 'control' ? `control ${source.control}` : source.from === 'numbers' ? `numbers ${source.numbers.map(text).join(' ')}` : source.from;
      lines.push(`uniform ${name} ${size} ${from}`);
    }
    for (const look of looks) lines.push(look.of === 'image' ? `look ${look.name} image` : `look ${look.name} picture ${look.picture} ${look.fit ?? (look.table ? 'table' : 'repeat')}`);
    lines.push(`sksl ${bytesOf(sksl)}`, sksl);
  }
  lines.push('end');
  return `${lines.join('\n')}\n`;
}

function bytesOf(text: string): number {
  let bytes = 0;
  for (const letter of text) {
    const code = letter.codePointAt(0)!;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}
