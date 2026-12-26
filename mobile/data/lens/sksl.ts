/**
 * What a shader of a creator is made of, read from its text before any graphics
 * card sees it (docs/tech/creators.md, section 9): what it asks for, how many
 * times it looks at a picture for each point, and how much it works. A card that
 * is given too much stops the whole phone, and there is no way to interrupt it,
 * so it is counted first. Pure; whether the text is right is for the compiler.
 */
export type Uniform = { name: string; size: 1 | 2 | 3 | 4; line: number };
export type Child = { name: string; line: number };

export type ScanWrong = {
  what:
    /** Not written in what a filter may use. */
    | 'directive' | 'type' | 'array' | 'child'
    /** A loop whose end is not a number known beforehand. */
    | 'loop'
    /** One name for two things: whoever counts would count one of them, and the card would run the other. */
    | 'twice'
    /** There is no `half4 main(float2 at)`. */
    | 'main';
  line: number;
  name?: string;
};

export type Scan = {
  uniforms: Uniform[];
  /** In the order they were written, which is the order the card wants them in. */
  children: Child[];
  /** It looks at the picture only at the point it is drawing, and once. */
  through: boolean;
  /** For each point: looks at a picture, and steps of work, with loops counted whole. */
  samples: number;
  cost: number;
  wrong: ScanWrong[];
};

type Token = { t: string; kind: 'word' | 'number' | 'sign'; line: number };

const SIZES = new Map<string, 1 | 2 | 3 | 4>([
  ['float', 1], ['half', 1], ['float2', 2], ['half2', 2], ['vec2', 2], ['float3', 3], ['half3', 3], ['vec3', 3], ['float4', 4], ['half4', 4], ['vec4', 4],
]);
/** What takes the card longer than adding does. */
const SLOW = new Set([
  'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'pow', 'exp', 'exp2', 'log', 'log2', 'sqrt', 'inversesqrt',
  'normalize', 'length', 'distance', 'reflect', 'refract', 'inverse', 'mod', 'smoothstep',
]);
const SLOW_COST = 4;
/** A look at a picture is eight additions: the card has to wait for it. */
const LOOK_COST = 8;
const LOOPS_MOST = 100_000;
const WRITES = new Set(['=', '+=', '-=', '*=', '/=', '++', '--']);

const LEXER = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|(\s+)|([A-Za-z_][A-Za-z0-9_]*)|((?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?[uUfFhH]?)|(<<=|>>=|\+\+|--|\+=|-=|\*=|\/=|%=|&=|\|=|\^=|==|!=|<=|>=|&&|\|\||\^\^|<<|>>|[\s\S])/g;

function tokensOf(source: string): Token[] {
  const tokens: Token[] = [];
  let line = 1;
  for (const m of source.matchAll(LEXER)) {
    const [t, comment, space, word, number] = m;
    if (comment === undefined && space === undefined) tokens.push({ t, kind: word !== undefined ? 'word' : number !== undefined ? 'number' : 'sign', line });
    for (const c of t) if (c === '\n') line++;
  }
  return tokens;
}

/** The place of the one that closes what is open at `from`. */
function closing(tokens: readonly Token[], from: number): number {
  const pairs: Record<string, string> = { '(': ')', '{': '}', '[': ']' };
  const wanted: string[] = [];
  for (let i = from; i < tokens.length; i++) {
    const { t, kind } = tokens[i];
    if (kind !== 'sign') continue;
    if (pairs[t]) wanted.push(pairs[t]);
    else if (t === wanted[wanted.length - 1] && wanted.pop() && !wanted.length) return i;
  }
  return tokens.length;
}

/** The number that a few signs and numbers come to, or null when it cannot be known here. */
function valueOf(tokens: readonly Token[], known: ReadonlyMap<string, number>): number | null {
  let i = 0;
  const sum = (): number | null => {
    let left = product();
    while (left !== null && (tokens[i]?.t === '+' || tokens[i]?.t === '-')) {
      const sign = tokens[i++].t;
      const right = product();
      left = right === null ? null : sign === '+' ? left + right : left - right;
    }
    return left;
  };
  const product = (): number | null => {
    let left = one();
    while (left !== null && (tokens[i]?.t === '*' || tokens[i]?.t === '/')) {
      const sign = tokens[i++].t;
      const right = one();
      left = right === null || (sign === '/' && right === 0) ? null : sign === '*' ? left * right : left / right;
    }
    return left;
  };
  const one = (): number | null => {
    const token = tokens[i++];
    if (!token) return null;
    if (token.t === '-' || token.t === '+') {
      const v = one();
      return v === null ? null : token.t === '-' ? -v : v;
    }
    if (token.kind === 'number') return parseFloat(token.t);
    const cast = ['int', 'float', 'half', 'short'].includes(token.t) && tokens[i]?.t === '(';
    if (token.kind === 'word' && !cast) return known.get(token.t) ?? null;
    if (cast) i++;
    else if (token.t !== '(') return null;
    const v = sum();
    return tokens[i++]?.t === ')' && v !== null ? (token.t === 'int' || token.t === 'short' ? Math.trunc(v) : v) : null;
  };
  const v = sum();
  return i === tokens.length ? v : null;
}

/** How many times a loop goes round: `int i = 0; i < 8; i++`, which is the only way SkSL lets one be written. */
function rounds(head: readonly Token[], known: ReadonlyMap<string, number>): number | null {
  const ends = head.flatMap((x, i) => (x.t === ';' ? [i] : []));
  if (ends.length !== 2) return null;
  const [from, test, step] = [head.slice(0, ends[0]), head.slice(ends[0] + 1, ends[1]), head.slice(ends[1] + 1)];
  const name = from[1]?.t;
  const start = from[2]?.t === '=' ? valueOf(from.slice(3), known) : null;
  const end = test[0]?.t === name ? valueOf(test.slice(2), known) : null;
  const signs = step.map((x) => x.t);
  const by = signs.includes('++') ? 1 : signs.includes('--') ? -1 : signs[1] === '+=' ? valueOf(step.slice(2), known) : signs[1] === '-=' ? -(valueOf(step.slice(2), known) ?? NaN) : null;
  if (start === null || end === null || by === null || !Number.isFinite(by) || by === 0) return null;
  const far = (end - start) / by;
  switch (test[1]?.t) {
    case '<': case '>':
      return Math.max(0, Math.ceil(far - 1e-9));
    case '<=': case '>=':
      return Math.max(0, Math.floor(far + 1e-9) + 1);
    case '!=':
      return far >= 0 && Number.isInteger(far) ? far : null;
    default:
      return null;
  }
}

/** Where the head of the loop at `i` closes, and where the loop itself ends. */
function loopAt(part: readonly Token[], i: number): { head: number; end: number } {
  const head = closing(part, i + 1);
  if (part[head + 1]?.t === '{') return { head, end: closing(part, head + 1) };
  if (part[head + 1]?.t === 'for') return { head, end: loopAt(part, head + 1).end };
  let end = head + 1;
  while (end < part.length && part[end].t !== ';') end = part[end].t === '(' ? closing(part, end) + 1 : end + 1;
  return { head, end };
}

type Work = { samples: number; cost: number };
type Function = { params: Token[]; body: Token[]; work?: Work };

export function scan(source: string): Scan {
  const tokens = tokensOf(source);
  const uniforms: Uniform[] = [];
  const children: Child[] = [];
  const wrong: ScanWrong[] = [];
  const known = new Map<string, number>();
  const functions = new Map<string, Function>();
  /** Where each constant is given its number, which is the only place where that may happen. */
  const given = new Set<number>();

  for (let i = 0; i < tokens.length; ) {
    const { t, line } = tokens[i];
    if (t === '#') {
      wrong.push({ what: 'directive', line });
      while (i < tokens.length && tokens[i].line === line) i++;
      continue;
    }
    // One thing at the top of the file: up to its `;`, or to the end of its body.
    let end = i;
    let body = -1;
    while (end < tokens.length && tokens[end].t !== ';') {
      if (tokens[end].t === '{') {
        body = end;
        end = closing(tokens, end);
        break;
      }
      end = tokens[end].t === '(' || tokens[end].t === '[' ? closing(tokens, end) + 1 : end + 1;
    }
    const parts = tokens.slice(i, end);
    const open = parts.findIndex((p) => p.t === '(' && parts[0].t !== 'layout');
    if (parts.some((p) => p.t === 'uniform')) readUniform(parts);
    else if (body >= 0 && open > 0) {
      const { t: name, line: at } = parts[open - 1];
      if (functions.has(name)) wrong.push({ what: 'twice', line: at, name });
      functions.set(name, { params: parts.slice(open + 1, closing(parts, open)), body: tokens.slice(body, end + 1) });
    } else if (parts[0]?.t === 'const' && parts[3]?.t === '=') {
      const v = valueOf(parts.slice(4), known);
      if (v !== null && !known.has(parts[2].t)) {
        known.set(parts[2].t, v);
        given.add(i + 2);
      }
    }
    i = end + 1;
  }

  function readUniform(parts: Token[]): void {
    let at = parts.findIndex((p) => p.t === 'uniform') + 1;
    // What goes with a colour, and how exact a number is, change nothing here.
    while (parts[at] && (parts[at].t === 'layout' || ['highp', 'mediump', 'lowp', 'in'].includes(parts[at].t))) at = parts[at].t === 'layout' ? closing(parts, at + 1) + 1 : at + 1;
    const type = parts[at];
    if (!type) return;
    const size = SIZES.get(type.t);
    for (let j = at + 1; j < parts.length; j++) {
      const name = parts[j];
      if (name.kind !== 'word') continue;
      if (parts[j + 1]?.t === '[') wrong.push({ what: 'array', line: name.line, name: name.t });
      else if (type.t === 'shader') children.push({ name: name.t, line: name.line });
      else if (size) uniforms.push({ name: name.t, size, line: name.line });
      else wrong.push({ what: type.t === 'colorFilter' || type.t === 'blender' ? 'child' : 'type', line: name.line, name: type.t });
      while (j + 1 < parts.length && parts[j + 1].t !== ',') j++;
    }
  }

  // A constant is a number for the whole file, and what a loop runs to. Another thing by its name, wherever it is, would
  // be another number there: it is declared after a type, or after a comma with a number of its own.
  tokens.forEach(({ t, kind, line }, i) => {
    if (kind !== 'word' || !known.has(t) || given.has(i)) return;
    const [before, after] = [tokens[i - 1], tokens[i + 1]?.t ?? ''];
    if (before?.t === '.') return;
    if ((before?.kind === 'word' && !['return', 'else', 'case'].includes(before.t)) || WRITES.has(after)) wrong.push({ what: 'twice', line, name: t });
  });

  const named = new Set(children.map((c) => c.name));
  const going = new Set<string>();

  /** What one run through these comes to, with what is inside a loop counted once for each round. */
  function workOf(part: readonly Token[]): Work {
    const all: Work = { samples: 0, cost: 0 };
    const add = (w: Work, times = 1) => {
      all.samples += w.samples * times;
      all.cost += w.cost * times;
    };
    for (let i = 0; i < part.length; i++) {
      const { t, kind, line } = part[i];
      if (t === 'for' && part[i + 1]?.t === '(') {
        const { head, end } = loopAt(part, i);
        const times = rounds(part.slice(i + 2, head), known);
        if (times === null) wrong.push({ what: 'loop', line });
        const once = workOf(part.slice(head + 1, end + 1));
        add({ samples: once.samples, cost: once.cost + 2 }, Math.min(LOOPS_MOST, times ?? 1));
        i = end;
      } else if (t === 'while' || t === 'do') wrong.push({ what: 'loop', line });
      else if (kind === 'word' && part[i + 1]?.t === '(') {
        const its = functions.get(t);
        if (its) add(callOf(t, its));
        else add({ samples: 0, cost: SLOW.has(t) ? SLOW_COST : 1 });
      } else if (kind === 'word' && named.has(t) && part[i + 1]?.t === '.' && part[i + 2]?.t === 'eval') {
        add({ samples: 1, cost: LOOK_COST });
        i += 2;
      } else if (kind === 'sign' && '+-*/<>?'.includes(t[0])) add({ samples: 0, cost: 1 });
    }
    return all;
  }
  function callOf(name: string, f: Function): Work {
    // One that calls itself is refused by the compiler, and must not keep this going either.
    if (going.has(name)) return { samples: 0, cost: 0 };
    going.add(name);
    f.work ??= workOf(f.body);
    going.delete(name);
    return f.work;
  }

  const main = functions.get('main');
  const point = main ? pointOf(main.params) : null;
  if (!main || !point) wrong.push({ what: 'main', line: tokens.findLast((x) => x.t === 'main')?.line ?? 1 });
  const { samples, cost } = main ? callOf('main', main) : { samples: 0, cost: 0 };
  return { uniforms, children, through: !!main && !!point && goesThrough(tokens, main, point), samples, cost, wrong };
}

/** The name `main` gives to the point it is asked for. */
function pointOf(params: readonly Token[]): string | null {
  const words = params.filter((p) => p.kind === 'word');
  return words.length === 2 && ['float2', 'vec2'].includes(words[0].t) ? words[1].t : null;
}

function goesThrough(tokens: readonly Token[], main: Function, point: string): boolean {
  const looks = (part: readonly Token[]) => part.flatMap((x, i) => (x.t === 'image' && part[i + 1]?.t === '.' && part[i + 2]?.t === 'eval' ? [i] : []));
  const all = looks(tokens);
  const own = looks(main.body);
  if (all.length !== 1 || own.length !== 1) return false;
  const [at] = own;
  const given = main.body.slice(at + 4, closing(main.body, at + 3));
  if (given.length !== 1 || given[0].t !== point) return false;
  // Inside a loop it looks more than once, and a point that was moved is another point.
  const loops = main.body.some((x, i) => x.t === 'for' && i < at && loopAt(main.body, i).end > at);
  const moved = main.body.some((x, i) => {
    if (x.t !== point) return false;
    const next = main.body[i + 1]?.t === '.' ? main.body[i + 3]?.t : main.body[i + 1]?.t;
    return WRITES.has(next ?? '') || ['++', '--'].includes(main.body[i - 1]?.t ?? '');
  });
  const handed = tokens.some((x) => x.t === 'out' || x.t === 'inout');
  return !loops && !moved && !handed;
}
