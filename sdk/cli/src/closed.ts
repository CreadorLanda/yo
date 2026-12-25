import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DIST } from './places.ts';

/**
 * The closed page a game runs in, by the very files the server uses
 * (server/internal/modules/webgames/closed), which the build copies here. The
 * words of the policy are put together as in its policy.go.
 */
const folder = path.join(DIST, 'closed');
const read = (name: string) => readFileSync(path.join(folder, name), 'utf8');
const lines = (name: string) =>
  read(name)
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
const hashOf = (script: string) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`;

/** What makes a window inside a page, or hides one from the guard. The server does not take a page with one written in it. */
export const INNER = /<(iframe|frame|frameset|object|embed|fencedframe|portal)\b|srcdoc|shadowroot/i;
const OPENING = /^\s*(<!doctype[^>]*>)?\s*(<html[^>]*>)?/i;
/**
 * The page has no origin, so to the browser its own files are somebody else's,
 * and what breaks in them is told as "Script error." and nothing more. Asked for
 * this way they say what broke and where, and a refused promise is heard too.
 */
const spoken = (html: string) => html.replace(/<script\b(?=[^>]*\ssrc\b)(?![^>]*\scrossorigin\b)/gi, '<script crossorigin');

export type Closed = {
  /** Changes when a rule does, and is in the address of every page. */
  rules: string;
  headers(o: { folder: string; apps: readonly string[]; network: readonly string[] }): Record<string, string>;
  guarded(html: string): string;
};

/** `more`: scripts of the Studio's own, that run after the guard and before the game. */
export function closedPage(more: readonly string[] = []): Closed {
  const policy = lines('policy.txt').join('; ');
  const features = lines('features.txt')
    .map((f) => `${f}=()`)
    .join(', ');
  const scripts = [read('guard.js'), ...(existsSync(path.join(folder, 'probe.js')) ? [read('probe.js')] : []), ...more];
  const hashes = scripts.map(hashOf).join(' ');
  return {
    rules: createHash('sha256')
      .update([policy, features, ...scripts].join('\0'))
      .digest('hex')
      .slice(0, 8),
    headers: ({ folder: dir, apps, network }) => ({
      'content-security-policy': policy
        .replace('connect-src {dir}', ['connect-src {dir}', ...network.flatMap((h) => [`https://${h}`, `wss://${h}`])].join(' '))
        .replaceAll('{dir}', dir)
        .replace('{guard}', hashes)
        .replace('{apps}', apps.join(' ') || "'none'"),
      'permissions-policy': features,
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
      'x-dns-prefetch-control': 'off',
      'access-control-allow-origin': '*',
      'cross-origin-resource-policy': 'cross-origin',
    }),
    guarded: (html) => spoken(html).replace(OPENING, (start) => start + scripts.map((s) => `<script>${s}</script>`).join('')),
  };
}

/** What a browser is told that each file is. What is not here is only bytes. */
const KINDS: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8',
  wasm: 'application/wasm',
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
  webm: 'video/webm',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  txt: 'text/plain; charset=utf-8',
};
export const kindOfFile = (name: string): string => KINDS[name.slice(name.lastIndexOf('.') + 1).toLowerCase()] ?? 'application/octet-stream';
