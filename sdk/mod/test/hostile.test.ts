import { expect, test } from 'bun:test';

import { makeTree } from '@/data/mods/nodes';
import { phone } from './phone';

test('a mod that breaks what the runtime stands on does not reach the app', async () => {
  const p = phone(`
import { chat } from '@zwosocial/mod/chat';
const real = JSON.stringify;
const more = [
  { t: 'do', name: 'open', args: ['screen', 1, {}] }, { t: 'do', name: 'effect', args: ['shake', { durationMs: 1e9 }] },
  // Turning either of these into words throws. On a phone, an error that leaves the host closes the app.
  { t: 'do', name: 'effect', args: [{ toString: 1, valueOf: 1 }] }, { t: 'call', id: 2, name: { toString: 1 }, args: [] },
  { t: 'do', name: '__proto__', args: [] }, { t: 'constructor' }, { t: 'has', what: 'command', id: '../../x', info: {} }, { t: 'has', what: 'screen', id: 'x', info: { title: { pt: 'a\u202eb', en: 7 } } },
  { t: 'draw', view: 1, ops: [['+', 1, 'WebView', { source: 'x' }], ['+', 2, 'View', {}], ['>', 2, [2]], ['>', 0, [2, 2, 99]], ['+', 3, 'View', {}], ['>', 2, [3]], ['>', 3, [2]]] },
  { t: 'call', id: 1, name: 'chat.send', args: ['another-chat', { text: 'x' }] }, null, 7, 'x'].map((x) => real(x)).join(',');
JSON.stringify = ((v: unknown) => real(v) + ',' + more) as typeof JSON.stringify;
console.log('vá');
`);
  const view = p.mod.open({ screen: 'nothing' });
  await p.settle();
  expect(p.of('open')).toEqual([]);
  expect(p.of('send')).toEqual([]);
  expect(p.of('effect').every(([e]) => (e as { ms: number }).ms <= 1200)).toBe(true);
  expect(p.mod.offers().commands).toEqual([]);
  expect(p.mod.offers().screens).toEqual([{ id: 'x', title: { pt: 'a b', en: 'a b' } }]);
  expect(view.tree.size()).toBeLessThan(4);
  expect(p.mod.over()).toBeNull();
});

test('a tree that goes round in circles, or without end, stays small', () => {
  const tree = makeTree();
  tree.apply(Array.from({ length: 9000 }, (_, i) => ['+', i + 1, 'View', {}]));
  expect(tree.size()).toBe(4000);
  tree.apply([['>', 0, [1]], ['>', 1, [2]], ['>', 2, [1]]]);
  tree.apply([['-', [1]]]);
  expect(tree.size()).toBe(3998);
  tree.apply('nothing');
  tree.apply([null, 3, ['+'], ['+', 1.5, 'View'], ['+', 7001, '__proto__', {}], ['=', 3, { __proto__: { style: 1 }, constructor: 1 }], ['>', 3, 'x']]);
  expect(tree.get(3)?.props).toEqual({});
});

test('a console without end is cut', async () => {
  const p = phone(`for (let i = 0; i < 5000; i++) console.log(i, 'x'.repeat(10));`);
  await p.settle();
  expect(p.logs.length).toBeLessThan(320);
});

test('a script that does not load says why', async () => {
  const p = phone(`import { nothing } from '@zwosocial/mod/ui'; nothing();`);
  await p.settle();
  expect(p.mod.over()?.why).toBe('load');
  expect(p.mod.over()?.detail).toContain('nothing');
  const other = phone(`import fs from 'node:fs'; fs.readFileSync('x');`);
  await other.settle();
  expect(other.mod.over()?.detail).toContain('there is no module "node:fs" in Zwo');
});

test('there is nothing of the phone in there', async () => {
  const p = phone(`console.log(Object.getOwnPropertyNames(globalThis).filter((n) => !/^(Object|Function|Array|String|Number|Boolean|Symbol|Math|JSON|Date|RegExp|Map|Set|WeakMap|WeakSet|WeakRef|FinalizationRegistry|Promise|Proxy|Reflect|BigInt|.*Error|.*Array|ArrayBuffer|DataView|Iterator|DOMException|(Async)?DisposableStack|globalThis|undefined|NaN|Infinity|parseInt|parseFloat|isNaN|isFinite|(en|de)codeURI(Component)?|escape|unescape|eval|atob|btoa|gc)$/.test(n)).sort().join(' '));`);
  await p.settle();
  expect(p.logs).toEqual(['log: cancelAnimationFrame clearInterval clearTimeout console performance queueMicrotask requestAnimationFrame setInterval setTimeout structuredClone']);
});
