/** The closed page a game runs in, by the very files the server uses (server/internal/modules/webgames/closed). */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const dir = path.join(import.meta.dirname, '../../server/internal/modules/webgames/closed');
const read = (name) => readFileSync(path.join(dir, name), 'utf8');
const lines = (name) =>
  read(name)
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
const guard = read('guard.js');
const hash = `'sha256-${createHash('sha256').update(guard).digest('base64')}'`;

/** For a game whose files are at `folder` (host and path), shown inside `apps`. */
export const headers = (folder, apps = []) => ({
  'content-security-policy': lines('policy.txt')
    .join('; ')
    .replaceAll('{dir}', folder)
    .replace('{guard}', hash)
    .replace('{apps}', apps.join(' ') || "'none'"),
  'permissions-policy': lines('features.txt')
    .map((f) => `${f}=()`)
    .join(', '),
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-dns-prefetch-control': 'off',
  'access-control-allow-origin': '*',
});
/** The first words of a page, when there is nothing to them (closed.go). An attribute with a `>` in it would swallow the guard. */
const opening = /^\s*(?:<!doctype[^>]*>)?\s*(?:<html(?:\s+[a-z-]+(?:="[^"<>]*")?)*\s*>)?/i;
export const guarded = (html) => html.replace(opening, (start) => `${start}<script>${guard}</script>`);

/** What the app adds to its own page, so that a game cannot take its frame somewhere else (mobile/components/web-games/frame.web.tsx). */
export const frame = (origin) => `<meta http-equiv="Content-Security-Policy" content="frame-src ${origin}">`;
