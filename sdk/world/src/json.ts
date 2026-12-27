import type { Both } from './piece.ts';

// Where things are in the text of a JSON file. `JSON.parse` does the reading; this only counts lines, and says where a
// file is broken, which each browser says in its own way or not at all.

class Broken extends Error {
  constructor(
    readonly at: number,
    readonly why: Both,
  ) {
    super(why.en);
  }
}

/** Goes through the text once. `tell` hears where each value begins. */
function walk(text: string, tell: (way: (string | number)[], at: number) => void) {
  let i = 0;
  const way: (string | number)[] = [];
  const no = (pt: string, en: string, at = i): never => {
    throw new Broken(at, { pt, en });
  };
  const space = () => {
    for (;;) {
      const c = text.charCodeAt(i);
      if (c === 32 || c === 10 || c === 13 || c === 9) i++;
      else return;
    }
  };
  const string = (): string => {
    const from = i++;
    let simple = true;
    for (;;) {
      const c = text.charCodeAt(i);
      if (c !== c || c === 10) no('há um texto sem aspas no fim.', 'a text has no quote at its end.', from);
      if (c === 34) break;
      if (c === 92) {
        simple = false;
        i++;
      }
      i++;
    }
    i++;
    if (simple) return text.slice(from + 1, i - 1);
    try {
      return JSON.parse(text.slice(from, i)) as string;
    } catch {
      return no('há um "\\" que não quer dizer nada.', 'there is a "\\" that means nothing.', from);
    }
  };
  const value = (deep: number): void => {
    space();
    tell(way, i);
    const c = text[i];
    if (deep > 64) no('está tudo dentro de tudo.', 'it goes too deep.');
    if (c === '"') return void string();
    if (c === '{' || c === '[') {
      const [from, end] = [i++, c === '{' ? '}' : ']'];
      space();
      if (text[i] === end) return void i++;
      for (let n = 0; ; n++) {
        space();
        if (text[i] === end) no('há uma vírgula a mais antes de fechar.', 'there is a comma too many before the end.');
        if (c === '{') {
          if (text[i] !== '"') no('o nome de um campo tem de estar entre aspas.', 'the name of a field has to be in quotes.');
          way.push(string());
          space();
          if (text[i++] !== ':') no('falta ":" depois do nome de um campo.', '":" is missing after the name of a field.', i - 1);
        } else way.push(n);
        value(deep + 1);
        way.pop();
        space();
        if (text[i] === ',') i++;
        else if (text[i] === end) return void i++;
        else if (i >= text.length) no(`"${c}" abre e nunca fecha.`, `"${c}" opens and never closes.`, from);
        else no('falta uma vírgula.', 'a comma is missing.');
      }
    }
    const word = /[-+\w.]*/y;
    word.lastIndex = i;
    const it = word.exec(text)![0];
    try {
      JSON.parse(it);
    } catch {
      no(it ? `"${it.slice(0, 20)}" não quer dizer nada aqui.` : 'falta um valor.', it ? `"${it.slice(0, 20)}" means nothing here.` : 'a value is missing.');
    }
    i += it.length;
  };
  value(0);
  space();
  if (i < text.length) no('há mais alguma coisa depois do fim.', 'there is something else after the end.');
}

const lineOf = (text: string, at: number) => {
  let n = 1;
  for (let i = text.indexOf('\n'); i >= 0 && i < at; i = text.indexOf('\n', i + 1)) n++;
  return n;
};

/** The line of each of these places, by its way in JSON. One that is not there gets the line of what it should be in. */
export function inJson(text: string, ways: readonly (readonly (string | number)[])[]): Map<string, number> {
  const out = new Map<string, number>();
  if (!ways.length) return out;
  const found = new Map<string, number>();
  const wanted = new Set(ways.flatMap((way) => way.map((_, i) => JSON.stringify(way.slice(0, i + 1))).concat('[]')));
  try {
    walk(text, (way, at) => {
      const key = JSON.stringify(way);
      if (wanted.has(key)) found.set(key, at);
    });
  } catch {
    // What was seen before it broke is still good.
  }
  for (const way of ways) {
    let at: number | undefined;
    for (let n = way.length; at === undefined && n >= 0; n--) at = found.get(JSON.stringify(way.slice(0, n)));
    out.set(JSON.stringify(way), lineOf(text, at ?? 0));
  }
  return out;
}

/** Where a text stops being JSON, and why. */
export function brokenAt(text: string): { line: number; why: Both } {
  try {
    walk(text, () => {});
  } catch (e) {
    if (e instanceof Broken) return { line: lineOf(text, e.at), why: e.why };
  }
  return { line: 1, why: { pt: 'não se percebe onde.', en: 'nobody can tell where.' } };
}
