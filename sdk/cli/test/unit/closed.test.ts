import { describe, expect, test } from 'bun:test';
import { closedPage, INNER } from '../../src/closed.ts';

const closed = await closedPage();
const dir = 'p1.localhost:1/g/a/b/';
const page = (html: string, more: object = {}) => closed('index.html', Buffer.from(html), { dir, apps: ['http://localhost:2'], ...more });
const policy = (more: object = {}) => page('<!doctype html>', more).headers['Content-Security-Policy'];

describe('the page of a game, as the server hands it out', () => {
  test('everything it may reach is its own folder, and only the Studio may show it', () => {
    expect(policy()).toContain('sandbox allow-scripts');
    expect(policy()).toContain(`connect-src ${dir};`);
    expect(policy()).toContain('frame-ancestors http://localhost:2');
    expect(policy()).not.toMatch(/[{}]/);
  });
  test('the hosts of the manifest are opened for calls, and for nothing else', () => {
    const rules = policy({ network: ['api.example.com'] });
    expect(rules).toContain(`connect-src ${dir} https://api.example.com wss://api.example.com;`);
    expect(rules.replace(/connect-src[^;]*/, '')).not.toContain('example.com');
  });
  test('the guard runs first, then what tells of the game, then the Studio, and only then the game', () => {
    const html = page('<!doctype html><script src="a.js"></script>', { probe: true, more: ['studio()'] }).html!;
    const at = ['RTCPeerConnection', 'securitypolicyviolation', 'studio()', 'src="a.js"'].map((s) => html.indexOf(s));
    expect(at.every((n, i) => n > 0 && (!i || n > at[i - 1]))).toBe(true);
    expect(page('<!doctype html>').html).not.toContain('securitypolicyviolation');
  });
  test('its scripts are asked for in a way that lets them say what broke', () => {
    expect(page('<!doctype html><script src="a.js"></script>').html).toMatch(/<script crossorigin[^>]* src="a\.js">|<script src="a\.js" crossorigin/);
  });
  test('rules that are different have another address, whatever the host is', () => {
    const id = (more: object) => closed('x.js', null, { dir: '', ...more }).rules;
    expect(id({})).toMatch(/^[0-9a-f]{16}$/);
    expect(id({ dir })).toBe(id({}));
    expect(new Set([id({}), id({ probe: true }), id({ network: ['a.b'] }), id({ more: ['x'] })]).size).toBe(4);
  });
  test('a window written in the page is seen', () => {
    for (const bad of ['<iframe src=x>', '<object data=x>', '<div srcdoc=x>', '<template shadowrootmode=open>']) expect(INNER.test(bad)).toBe(true);
    expect(INNER.test('<canvas></canvas><p>an iframe</p>')).toBe(false);
  });
});
