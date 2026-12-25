import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { INNER, kindOfFile, type Closed } from '../closed.ts';
import { weightOf, type Package, type Packed } from '../files.ts';
import type { Manifest } from '../project.ts';
import type { Round } from './protocol.ts';

/** How many packages stay open to be asked for: a phone may still be loading the one before. */
const KEPT = 4;
const HOST = /^[A-Za-z0-9.-]+(:\d{1,5})?$/;

type Open = { files: Package; network: string[] };

/** A page that the server would not take, and what is in it. */
export type Refused = { path: string; what: string };

/**
 * Hands out the packages, as the server does: at an address with their hash in
 * it, and with every rule. It listens on a port of its own, so that a game has
 * another origin than the Studio, and answers to any host of this computer, so
 * that each phone can have one and, with it, a process of its own.
 */
export class Pages {
  private readonly open = new Map<string, Open>();
  private readonly server: Server;
  private n = 0;
  constructor(
    private readonly closed: Closed,
    /** Who may show a page inside its own: the Studio. */
    private readonly apps: () => readonly string[],
  ) {
    this.server = createServer((req, res) => this.answer(req, res));
  }

  listen(port: number): Promise<number> {
    return listen(this.server, port);
  }

  /** Makes a package reachable, and says where. Null when nothing in it changed. */
  put(files: Package, manifest: Manifest | null, hash: string, ms: number, last: Round | null): Round | null {
    if (last?.hash === hash) return null;
    const id = typeof manifest?.id === 'string' && /^[a-z0-9.-]{1,64}$/.test(manifest.id) ? manifest.id : 'game';
    const folder = `/g/${id}/${hash.slice(0, 16)}-${this.closed.rules}/`;
    const asked = Array.isArray(manifest?.permissions) && manifest.permissions.includes('network') && Array.isArray(manifest.network) ? manifest.network : [];
    this.open.delete(folder);
    this.open.set(folder, { files, network: asked.filter((h): h is string => typeof h === 'string' && /^[A-Za-z0-9.-]{1,253}$/.test(h)).slice(0, 10) });
    for (const old of [...this.open.keys()].slice(0, -KEPT)) this.open.delete(old);
    return {
      n: ++this.n,
      folder,
      entry: typeof manifest?.entry === 'string' ? manifest.entry : 'index.html',
      hash,
      size: weightOf(files.values()),
      files: files.size,
      ms,
    };
  }

  /** The first page that has a window written in it. The guard would come too late for that one. */
  static refuses(files: Package): Refused | null {
    for (const f of files.values()) {
      if (!f.path.endsWith('.html')) continue;
      const found = INNER.exec(Buffer.from(f.read()).toString('utf8'));
      if (found) return { path: f.path, what: found[0] };
    }
    return null;
  }

  file(folder: string, name: string): Packed | undefined {
    return this.open.get(folder)?.files.get(name);
  }

  private answer(req: IncomingMessage, res: ServerResponse): void {
    const at = decode(req.url ?? '/');
    // Asked once by the Studio, to know whether this browser finds the phones' own hosts.
    if (at === '/here') return void res.writeHead(204, { 'access-control-allow-origin': '*' }).end();
    const [, folder, name] = /^(\/g\/[^/]+\/[^/]+\/)(.*)$/.exec(at) ?? [];
    const open = folder ? this.open.get(folder) : undefined;
    const file = open?.files.get(name);
    const host = req.headers.host ?? '';
    if (!open || !file || !HOST.test(host)) return void res.writeHead(404, { 'cache-control': 'no-store', 'access-control-allow-origin': '*' }).end();
    const kind = kindOfFile(file.path);
    res.setHeader('content-type', kind);
    res.setHeader('cache-control', 'no-store');
    for (const [k, v] of Object.entries(this.closed.headers({ folder: host + folder, apps: this.apps(), network: open.network }))) res.setHeader(k, v);
    let data: Uint8Array;
    try {
      data = file.read();
    } catch {
      return void res.writeHead(404).end();
    }
    send(req, res, kind.startsWith('text/html') ? Buffer.from(this.closed.guarded(Buffer.from(data).toString('utf8'))) : data);
  }

  close(): void {
    this.server.closeAllConnections();
    this.server.close();
  }
}

/** The path that was asked for, with nothing after it. A bad one is no path at all. */
export function decode(url: string): string {
  try {
    return decodeURIComponent(url.split(/[?#]/)[0]);
  } catch {
    return '';
  }
}

/** All of a file, or the piece that was asked for: a phone plays sound in pieces. */
function send(req: IncomingMessage, res: ServerResponse, data: Uint8Array): void {
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  res.setHeader('accept-ranges', 'bytes');
  if (range && (range[1] || range[2])) {
    const from = range[1] ? Number(range[1]) : Math.max(0, data.length - Number(range[2]));
    const to = range[1] && range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1;
    if (from > to || from >= data.length) return void res.writeHead(416, { 'content-range': `bytes */${data.length}` }).end();
    res.writeHead(206, { 'content-range': `bytes ${from}-${to}/${data.length}`, 'content-length': to - from + 1 });
    return void res.end(req.method === 'HEAD' ? undefined : data.subarray(from, to + 1));
  }
  res.writeHead(200, { 'content-length': data.length });
  res.end(req.method === 'HEAD' ? undefined : data);
}

/** On the port that was asked for or, when somebody has it, the next one that is free. Only this computer can reach it. */
export async function listen(server: Server, port: number, tries = 20): Promise<number> {
  for (let i = 0; ; i++) {
    const at = port ? port + i : 0;
    const taken = await new Promise<NodeJS.ErrnoException | null>((done) => {
      const no = (e: NodeJS.ErrnoException) => done(e);
      server.once('error', no);
      server.listen(at, '127.0.0.1', () => {
        server.off('error', no);
        done(null);
      });
    });
    if (!taken) return (server.address() as { port: number }).port;
    if (!['EADDRINUSE', 'EACCES'].includes(taken.code ?? '') || !port || i >= tries) throw taken;
  }
}
