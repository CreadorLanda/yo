import { existsSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import path from 'node:path';
import { DIST } from '../places.ts';
import { decode, listen } from './pages.ts';
import type { Patch, StudioState, Word } from './protocol.ts';

/** What the page asks the command line to do. What it answers goes back as JSON. */
export type Actions = Record<string, (given: Record<string, unknown>) => unknown>;

const FILES: Record<string, [file: string, kind: string]> = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/studio.js': ['studio.js', 'text/javascript; charset=utf-8'],
  '/studio.css': ['studio.css', 'text/css; charset=utf-8'],
  '/world.js': ['world.js', 'text/javascript; charset=utf-8'],
  '/world.css': ['world.css', 'text/css; charset=utf-8'],
  '/pieces.webp': ['pieces.webp', 'image/webp'],
};
/** What more than one of those scripts has in common. */
const PART = /^\/(part-[A-Z0-9]{4,16}\.js)$/;
/** The typefaces that a theme can ask for (studio/type.mjs). */
const TYPE = /^\/(type\/[a-z0-9-]{1,40}\.woff2)$/;
/** What each world that one can begin from looks like (studio/world/begins). */
const BEGIN = /^\/(begins\/[a-z0-9-]{1,40}\.webp)$/;
/** What draws a filter, and the pictures it is tried on (studio/lens). */
const LENS = /^\/(lens\/(?:engine\.js|canvaskit\.wasm|[a-z]{1,20}\.jpg))$/;
const LENS_KINDS: Record<string, string> = { js: 'text/javascript; charset=utf-8', wasm: 'application/wasm', jpg: 'image/jpeg' };
/** A picture of a phone goes up to be written in the project, and nothing is larger than that. */
const ASKED_MOST = 24 * 1024 * 1024;

/**
 * The server of the Studio's own page. It can write in the project and send it to
 * the gallery in the name of whoever is signed in, so it answers to nobody but
 * itself: not to another page of the same browser, and not to a name that
 * somebody else made point to this computer.
 */
export class Host {
  private readonly server: Server;
  private readonly ears = new Set<ServerResponse>();
  private port = 0;
  /** Where the pages of the phones come from, for the rules of this page. */
  frames: readonly string[] = [];
  constructor(
    private now: StudioState,
    private readonly actions: Actions,
  ) {
    this.server = createServer((req, res) => void this.answer(req, res));
  }

  async listen(port: number): Promise<void> {
    this.port = await listen(this.server, port);
  }
  get url(): string {
    return `http://localhost:${this.port}/`;
  }
  /** This page, by each name that it answers to. */
  get origins(): string[] {
    return ['localhost', '127.0.0.1'].map((h) => `http://${h}:${this.port}`);
  }
  get state(): StudioState {
    return this.now;
  }
  get watched(): boolean {
    return this.ears.size > 0;
  }

  /** What is new, to every page that is open. */
  patch(more: Patch): void {
    this.now = { ...this.now, ...more };
    this.tell('patch', more);
  }
  say(word: Word): void {
    this.tell('word', word);
  }
  private tell(event: string, data: object): void {
    for (const ear of this.ears) ear.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }

  private async answer(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const at = decode(req.url ?? '/');
    if (!this.origins.includes(`http://${req.headers.host}`)) return void res.writeHead(403).end();
    if (req.method === 'POST' && at.startsWith('/do/')) return this.act(req, res, at.slice(4));
    if (req.method !== 'GET') return void res.writeHead(405).end();
    if (at === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(`retry: 700\nevent: all\ndata: ${JSON.stringify(this.now)}\n\n`);
      this.ears.add(res);
      return void res.on('close', () => this.ears.delete(res));
    }
    const type = TYPE.exec(at)?.[1];
    const part = PART.exec(at)?.[1];
    const lens = LENS.exec(at)?.[1];
    const begin = BEGIN.exec(at)?.[1];
    const isThere = (name: string | undefined): name is string => !!name && existsSync(path.join(DIST, 'studio', name));
    const file =
      FILES[at] ??
      (isThere(type) ? [type, 'font/woff2'] : isThere(begin) ? [begin, 'image/webp'] : isThere(part) ? [part, 'text/javascript; charset=utf-8'] : isThere(lens) ? [lens, LENS_KINDS[lens.split('.').pop()!]] : undefined);
    if (!file) return void res.writeHead(404).end();
    const frames = this.frames.join(' ');
    res.writeHead(200, {
      'content-type': file[1],
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy': `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: ${frames}; font-src 'self'; connect-src 'self' ${frames}; frame-src ${frames}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
    });
    res.end(readFileSync(path.join(DIST, 'studio', file[0])));
  }

  private async act(req: IncomingMessage, res: ServerResponse, name: string): Promise<void> {
    // A page from elsewhere cannot set this header without asking first, and here nobody says yes.
    if (req.headers['x-zwo'] !== 'studio' || (req.headers.origin && !this.origins.includes(req.headers.origin))) return void res.writeHead(403).end();
    const action = Object.hasOwn(this.actions, name) ? this.actions[name] : undefined;
    if (!action) return void res.writeHead(404).end();
    const parts: Buffer[] = [];
    let size = 0;
    for await (const part of req) {
      size += (part as Buffer).length;
      if (size > ASKED_MOST) return void res.writeHead(413).end();
      parts.push(part as Buffer);
    }
    let code = 200;
    let body: unknown;
    try {
      const given = parts.length ? (JSON.parse(Buffer.concat(parts).toString('utf8')) as unknown) : {};
      body = await action(typeof given === 'object' && given !== null ? (given as Record<string, unknown>) : {});
    } catch (e) {
      const { message, why, next, id } = e as Error & { why?: string; next?: string; id?: string };
      code = 422;
      body = { error: { id, message, why, next } };
    }
    res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(body ?? {}));
  }

  close(): void {
    this.tell('word', { type: 'bye' });
    for (const ear of this.ears) ear.end();
    this.server.closeAllConnections();
    this.server.close();
  }
}
