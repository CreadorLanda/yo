import { describe, expect, test } from 'bun:test';
import { readArgs } from '../../src/args.ts';
import { Fail } from '../../src/fail.ts';
import { langOf, wordsOf } from '../../src/lang.ts';

const w = wordsOf('en');
const read = (line: string) => readArgs(line.split(' ').filter(Boolean), w);
const refused = (line: string): Fail => {
  try {
    read(line);
  } catch (e) {
    if (e instanceof Fail) return e;
  }
  throw new Error(`"${line}" was taken`);
};

describe('what was asked for', () => {
  test('nothing at all asks what to make', () => {
    expect(read('')).toEqual({ command: null, kind: undefined, args: [], flags: {} });
    expect(read('mod')).toMatchObject({ command: null, kind: 'mod' });
  });
  test('both ways of saying it', () => {
    expect(read('dev ./build')).toMatchObject({ command: 'dev', kind: undefined, args: ['./build'] });
    expect(read('game dev ./build')).toMatchObject({ command: 'dev', kind: 'game', args: ['./build'] });
    expect(read('mod new shake')).toMatchObject({ command: 'new', kind: 'mod', args: ['shake'] });
  });
  test('a flag takes the next word only when it needs one', () => {
    expect(read('dev --port 4000 build')).toMatchObject({ args: ['build'], flags: { port: 4000 } });
    expect(read('dev --no-open build --phones=8')).toMatchObject({ args: ['build'], flags: { open: false, phones: 8 } });
    expect(read('new --name Corrida together')).toMatchObject({ args: ['together'], flags: { name: 'Corrida' } });
    expect(readArgs(['new', 'together', '--name', 'Corrida de Luanda', '-y'], w)).toMatchObject({
      args: ['together'],
      flags: { name: 'Corrida de Luanda', yes: true },
    });
  });
  test('a folder that is called like a kind is still a folder', () => {
    expect(read('dev game')).toMatchObject({ command: 'dev', kind: undefined, args: ['game'] });
    expect(read('theme dev theme')).toMatchObject({ kind: 'theme', args: ['theme'] });
  });
  test('what follows two dashes is taken as it is', () => {
    expect(read('test -- --odd.test.ts')).toMatchObject({ args: ['--odd.test.ts'] });
  });
});

describe('what is not known', () => {
  test('says the nearest command, and how to see them all', () => {
    expect(refused('sumbit')).toMatchObject({ code: 2, next: 'zwo submit' });
    expect(refused('mod nwe')).toMatchObject({ next: 'zwo mod new' });
    expect(refused('bananas')).toMatchObject({ next: 'zwo help' });
  });
  test('a flag of another command, a flag with nothing, a number that is not one', () => {
    expect(refused('dev --fix')).toMatchObject({ id: 'flag.unknown', next: 'zwo help dev' });
    expect(refused('dev --prot 1').why).toContain('--port');
    expect(refused('dev --port')).toMatchObject({ id: 'flag.empty' });
    expect(refused('dev --port abc')).toMatchObject({ id: 'flag.number' });
    expect(refused('logout now')).toMatchObject({ id: 'args.many' });
  });
});

test('the language of the computer', () => {
  const none = () => 'fr-FR';
  expect(langOf(undefined, { LANG: 'pt_AO.UTF-8' }, none)).toBe('pt');
  expect(langOf(undefined, { LC_ALL: 'en_US.UTF-8', LANG: 'pt_PT' }, none)).toBe('en');
  expect(langOf('pt', { LANG: 'en_US' }, none)).toBe('pt');
  expect(langOf(undefined, { LANG: 'C.UTF-8' }, () => 'pt-BR')).toBe('pt');
  expect(langOf(undefined, {}, none)).toBe('en');
});
