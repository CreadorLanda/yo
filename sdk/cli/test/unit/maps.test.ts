import { describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { isOwn, Maps, readMap, readStack } from '../../src/maps.ts';

describe('where something was written', () => {
  test('a place in what esbuild put together leads to the line of its author', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'zwo-maps-'));
    writeFileSync(path.join(dir, 'a.ts'), "import { boom } from './b';\n\nexport function start(): void {\n  boom(1);\n}\nstart();\n");
    writeFileSync(path.join(dir, 'b.ts'), '// what breaks\nexport const boom = (n: number) => {\n  throw new Error(`broke ${n}`);\n};\n');
    const { outputFiles } = await esbuild.build({
      entryPoints: ['a.ts'],
      absWorkingDir: dir,
      bundle: true,
      minify: true,
      write: false,
      sourcemap: 'external',
      outdir: path.join(dir, 'dist'),
    });
    rmSync(dir, { recursive: true });
    const text = (end: string) => outputFiles.find((f) => f.path.endsWith(end))!.text;
    const maps = new Maps(new Map([['a.js', text('.map')]]), 'dist');
    const code = text('a.js');
    const line = code.split('\n').findIndex((l) => l.includes('throw')) + 1;
    const column = code.split('\n')[line - 1].indexOf('throw') + 1;
    const [step] = maps.steps(`Error: broke 1\n    at o (http://p1.localhost:4871/g/ao.x/12ab-cd/a.js:${line}:${column})`);
    expect(step).toMatchObject({ name: 'o', at: 'a.js', spot: { file: 'b.ts', line: 3, column: 3 } });
    expect(step.spot!.around!.map((l) => l.text)).toContain('  throw new Error(`broke ${n}`);');
    expect(isOwn(step.spot)).toBe(true);
  });
  test('a map that is not one says nothing, and neither does a place it does not know', () => {
    expect(readMap('not json')).toBeNull();
    expect(readMap('{"version":3}')).toBeNull();
    const maps = new Maps(new Map(), 'dist');
    expect(maps.steps('x@http://h/g/a/b/c.js:1:1')).toEqual([{ name: 'x', at: 'c.js', line: 1, column: 1 }]);
  });
});

test('the stack of each browser', () => {
  expect(
    readStack(
      'TypeError: x is not a function\n    at Ship.move (http://p1.localhost:1/g/a/b/main.js:10:5)\n    at async http://p1.localhost:1/g/a/b/main.js:20:7\n    at new Foo (http://h/m.js:1:2)',
    ),
  ).toEqual([
    { name: 'Ship.move', at: 'http://p1.localhost:1/g/a/b/main.js', line: 10, column: 5 },
    { at: 'http://p1.localhost:1/g/a/b/main.js', line: 20, column: 7 },
    { name: 'Foo', at: 'http://h/m.js', line: 1, column: 2 },
  ]);
  expect(readStack('move@http://h/g/a/b/main.js:10:5\n@http://h/g/a/b/main.js:20:7\nglobal code@http://h/x.js:3:4')).toEqual([
    { name: 'move', at: 'http://h/g/a/b/main.js', line: 10, column: 5 },
    { at: 'http://h/g/a/b/main.js', line: 20, column: 7 },
    { name: 'global code', at: 'http://h/x.js', line: 3, column: 4 },
  ]);
});
