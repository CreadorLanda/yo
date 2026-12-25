import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { closedPage, INNER } from '../../src/closed.ts';
import { DIST } from '../../src/places.ts';

if (!existsSync(path.join(DIST, 'closed/guard.js'))) throw new Error('Run "bun run build" first: these tests read the rules that it copies');
const closed = closedPage(['/* ours */']);
const policy = (network: string[] = []) => closed.headers({ folder: 'p1.localhost:1/g/a/b/', apps: ['http://localhost:2'], network })['content-security-policy'];

describe('the page of a game, as the server hands it out', () => {
  test('everything it may reach is its own folder, and only the Studio may show it', () => {
    const rules = policy();
    expect(rules).toContain('sandbox allow-scripts');
    expect(rules).toContain('connect-src p1.localhost:1/g/a/b/;');
    expect(rules).toContain('frame-ancestors http://localhost:2');
    expect(rules).not.toMatch(/[{}]/);
    // The guard, what the Studio adds, and nothing written in the page itself.
    expect(rules).not.toContain("script-src 'unsafe-inline'");
    expect(rules.match(/'sha256-/g)!.length).toBeGreaterThanOrEqual(2);
  });
  test('the hosts of the manifest are opened for calls, and for nothing else', () => {
    const rules = policy(['api.example.com']);
    expect(rules).toContain('connect-src p1.localhost:1/g/a/b/ https://api.example.com wss://api.example.com;');
    expect(rules.replace(/connect-src[^;]*/, '')).not.toContain('example.com');
  });
  test('the guard runs before the first line of the game, whatever the page begins with', () => {
    for (const page of ['<!doctype html><html lang="pt"><script src="a.js"></script>', '<script src="a.js"></script>', '  <HTML>\n<body>'])
      expect(closed.guarded(page)).toMatch(/^\s*(<!doctype html>)?\s*(<html[^>]*>)?<script>\/\/ Runs before the first line/i);
  });
  test('its scripts are asked for in a way that lets them say what broke', () => {
    const page = (tag: string) => closed.guarded(`<!doctype html>${tag}</script>`).split('</script>').at(-2)!.replace('<!doctype html>', '');
    expect(page('<script src="a.js">')).toBe('<script crossorigin src="a.js">');
    expect(page('<script type="module" src=a.js>')).toBe('<script crossorigin type="module" src=a.js>');
    expect(page('<script crossorigin="anonymous" src="a.js">')).toBe('<script crossorigin="anonymous" src="a.js">');
    expect(page('<script data-src="a.js">')).toBe('<script data-src="a.js">');
  });
  test('a window written in the page is seen', () => {
    for (const bad of ['<iframe src=x>', '<object data=x>', '<div srcdoc=x>', '<template shadowrootmode=open>']) expect(INNER.test(bad)).toBe(true);
    expect(INNER.test('<canvas></canvas><p>an iframe</p>')).toBe(false);
  });
});
