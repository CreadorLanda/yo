import { createHmac } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP } from 'node:net';

/**
 * Calls to addresses group admins choose. The bots share a host with the API,
 * so none of these may ever reach a private address: the name is resolved
 * here, every answer is checked, and the connection goes to the address that
 * was checked, so the name cannot resolve to something else in between.
 */

export const MAX_URL = 2048;
const TIMEOUT_MS = 10_000;

const blocked = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const)
  blocked.addSubnet(net, bits, 'ipv4');
// Of IPv6, only global unicast (2000::/3) is public, less the ranges in it
// that carry an IPv4 address or are not routed.
const global6 = new BlockList();
global6.addSubnet('2000::', 3, 'ipv6');
for (const [net, bits] of [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
] as const)
  blocked.addSubnet(net, bits, 'ipv6');

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, 'ipv4');
  if (family === 6) return global6.check(address, 'ipv6') && !blocked.check(address, 'ipv6');
  return false;
}

/** The URL when it may be used, or null. `allowPrivate` is for development and tests. */
export function parseTarget(raw: string, allowPrivate = false): URL | null {
  const s = raw.trim();
  if (!s || s.length > MAX_URL) return null;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.username || u.password || u.hash) return null;
  if (u.protocol !== 'https:' && !(allowPrivate && u.protocol === 'http:')) return null;
  if (allowPrivate) return u;
  const host = hostOf(u).toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost')) return null;
  if (isIP(host) && !isPublicAddress(host)) return null;
  return u;
}

const hostOf = (u: URL) => u.hostname.replace(/^\[|\]$/g, '');

export type Resolver = (host: string) => Promise<string[]>;

const resolve: Resolver = async (host) => (await lookup(host, { all: true })).map((a) => a.address);

export type CallOptions = {
  method: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  /** Read at most this many bytes of the answer; more is an error. 0 reads none. */
  maxBytes?: number;
  allowPrivate?: boolean;
  resolver?: Resolver;
};

export type CallResult = { status: number; type: string; body: Buffer };

/** One request, no redirects, at most ten seconds in all. */
export async function call(url: URL, opts: CallOptions): Promise<CallResult> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const host = hostOf(url);
  const addresses = isIP(host) ? [host] : await withSignal((opts.resolver ?? resolve)(host), signal);
  if (!addresses.length) throw new Error('host_not_found');
  // One inward answer refuses the name: a mix is how a guard gets bypassed.
  if (!opts.allowPrivate && !addresses.every(isPublicAddress)) throw new Error('address_not_public');
  const address = addresses.find((a) => isIP(a) === 4) ?? addresses[0];
  const secure = url.protocol === 'https:';

  return new Promise((done, fail) => {
    const req = (secure ? https : http).request(
      {
        host: address,
        port: url.port || (secure ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: opts.method,
        // The certificate is checked against the name, not the address.
        ...(secure && !isIP(host) ? { servername: host } : {}),
        headers: {
          'User-Agent': 'ZwoSocial-Webhooks/1.0',
          ...opts.headers,
          Host: url.host,
          ...(opts.body !== undefined ? { 'Content-Length': String(Buffer.byteLength(opts.body)) } : {}),
        },
        signal,
      },
      (res) => {
        const result = (body: Buffer) => done({ status: res.statusCode ?? 0, type: String(res.headers['content-type'] ?? ''), body });
        const max = opts.maxBytes ?? 0;
        if (!max) {
          result(Buffer.alloc(0));
          res.destroy();
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (c: Buffer) => {
          size += c.length;
          if (size > max) {
            fail(new Error('answer_too_large'));
            res.destroy();
            return;
          }
          chunks.push(c);
        });
        res.on('end', () => result(Buffer.concat(chunks)));
        res.on('error', fail);
      },
    );
    req.on('error', (e) => fail(signal.aborted ? new Error('timeout') : e));
    req.end(opts.body);
  });
}

function withSignal<T>(p: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((done, fail) => {
    signal.addEventListener('abort', () => fail(new Error('timeout')), { once: true });
    p.then(done, fail);
  });
}

/** The value of X-ZwoSocial-Signature: the same signing as the bot gateway's webhooks. */
export function sign(secret: string, timestamp: number, body: string): string {
  return `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
}
