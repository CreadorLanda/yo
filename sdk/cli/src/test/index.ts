import { isDeepStrictEqual } from 'node:util';
import type { Body, Expects, Given, TestOptions } from '../../test.d.ts';

/**
 * What a test imports from `zwo/test`. It only writes down what there is to
 * play; `zwo test` plays it (run.ts), and reads it from this same module.
 */
export type Written = { name: string; body: Body; how: 'usual' | 'skip' | 'only'; options: TestOptions; from: string };
export const written: Written[] = [];

const write =
  (how: Written['how']) =>
  (name: string, body: Body, options: TestOptions = {}): void => {
    written.push({ name, body, how, options, from: new Error().stack ?? '' });
  };
export const test = Object.assign(write('usual'), { skip: write('skip'), only: write('only') });

/** Something was not as the test says it should be. */
export class Differs extends Error {
  constructor(
    message: string,
    readonly wanted?: unknown,
    readonly got?: unknown,
  ) {
    super(message);
  }
}
const said = (v: unknown): string => {
  if (typeof v === 'function') return v.name || 'a function';
  if (v instanceof RegExp) return String(v);
  try {
    const text = JSON.stringify(v, (_, it: unknown) => (typeof it === 'bigint' ? `${it}n` : it));
    return text === undefined ? String(v) : text.length > 300 ? `${text.slice(0, 300)}…` : text;
  } catch {
    return String(v);
  }
};
const parts = (all: unknown, one: unknown): boolean =>
  typeof all === 'string' ? all.includes(String(one)) : Array.isArray(all) ? all.some((it) => isDeepStrictEqual(it, one)) : false;
/** Whether everything that is asked for is there, whatever else there is. */
const holds = (all: unknown, some: unknown): boolean => {
  if (typeof some !== 'object' || some === null) return Object.is(all, some);
  if (typeof all !== 'object' || all === null) return false;
  return Object.entries(some).every(([k, v]) => holds((all as Record<string, unknown>)[k], v));
};

function expects(got: unknown, not: boolean): Expects {
  const must = (is: boolean, words: string, wanted?: unknown) => {
    if (is === not) throw new Differs(`Expected ${said(got)} ${not ? 'not ' : ''}${words}`, wanted, got);
  };
  const number = (v: unknown) => {
    if (typeof v !== 'number') throw new Differs(`Expected a number, and got ${said(v)}`);
    return v;
  };
  return {
    get not() {
      return expects(got, !not);
    },
    toBe: (v) => must(Object.is(got, v), `to be ${said(v)}`, v),
    toEqual: (v) => must(isDeepStrictEqual(got, v), `to equal ${said(v)}`, v),
    toMatchObject: (v) => must(holds(got, v), `to have ${said(v)}`, v),
    toBeTruthy: () => must(!!got, 'to be something'),
    toBeFalsy: () => must(!got, 'to be nothing'),
    toBeGreaterThan: (v) => must(number(got) > v, `to be more than ${v}`, v),
    toBeLessThan: (v) => must(number(got) < v, `to be less than ${v}`, v),
    toBeCloseTo: (v, by = 0.01) => must(Math.abs(number(got) - v) <= by, `to be ${v}, or ${by} from it`, v),
    toContain: (v) => must(parts(got, v), `to have ${said(v)} in it`, v),
    toMatch: (v) => must(v.test(String(got)), `to match ${v}`, v),
    toHaveLength: (v) =>
      must((got as { length?: number } | null)?.length === v, `to have ${v} in it, and it has ${(got as { length?: number } | null)?.length}`, v),
  };
}
export const expect = (got: unknown): Expects => expects(got, false);
export type { Given };
