/**
 * What a URL is, before anything opens it (#348, #349).
 *
 * Pure, so the rules can be tested without a device: which URLs may open at
 * all, and which ones are ZwoSocial's own links — those never reach a
 * browser; they open a native modal instead.
 */

export type OfficialLinkType = 'invite' | 'channel' | 'profile' | 'bot' | 'live' | 'post' | 'story';

export type OfficialLink = { type: OfficialLinkType; id: string };

/** Path prefix → link type, shared by the public domain and the app scheme. */
const PREFIXES: Record<string, OfficialLinkType> = {
  i: 'invite',
  c: 'channel',
  u: 'profile',
  b: 'bot',
  l: 'live',
  p: 'post',
  s: 'story',
};

const APP_SCHEME = 'zwosocial:';

/** Schemes a link in a message may never use. */
const REFUSED = new Set(['javascript:', 'data:', 'file:', 'intent:', 'content:', 'vbscript:', 'blob:']);

const ID_SHAPE = /^[A-Za-z0-9_-]{2,64}$/;

/**
 * The hosts our links live on. The public link host comes from the build
 * (EXPO_PUBLIC_LINK_HOST), falling back to the API's host.
 */
export function officialHosts(env: { linkHost?: string; apiUrl?: string } = defaultEnv()): string[] {
  const hosts = new Set<string>();
  if (env.linkHost) hosts.add(env.linkHost.toLowerCase());
  if (env.apiUrl) {
    try {
      hosts.add(new URL(env.apiUrl).host.toLowerCase());
    } catch {
      // A malformed build variable simply adds nothing.
    }
  }
  return [...hosts].filter((h) => h && !/^(localhost|127\.|10\.|192\.168\.)/.test(h));
}

function defaultEnv() {
  return {
    linkHost: process.env.EXPO_PUBLIC_LINK_HOST,
    apiUrl: process.env.EXPO_PUBLIC_API_URL,
  };
}

/**
 * Turn what someone typed into an openable URL, or null if it must not open.
 * `www.example.com` gains https; unknown or dangerous schemes are refused.
 */
export function normalizeUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  const scheme = url.protocol.toLowerCase();
  if (REFUSED.has(scheme)) return null;
  if (scheme === APP_SCHEME) return withScheme;
  if (scheme !== 'https:' && scheme !== 'http:') return null;
  if (!url.hostname) return null;
  return url.toString();
}

function isPrivateIPv4(host: string): boolean {
  const parts = host.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b, c] = parts;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 0 || b === 168)) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113);
}

function isPrivateIPv6(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === '::' || host === '::1' || /^(fc|fd|fe[89ab]|ff)/.test(host) || host.startsWith('2001:db8:')) {
    return true;
  }
  if (!host.startsWith('::ffff:')) return host.startsWith('::');
  const mapped = host.slice('::ffff:'.length);
  if (mapped.includes('.')) return isPrivateIPv4(mapped);
  const words = mapped.split(':');
  if (words.length !== 2) return true;
  const high = Number.parseInt(words[0], 16);
  const low = Number.parseInt(words[1], 16);
  if (!Number.isFinite(high) || !Number.isFinite(low)) return true;
  return isPrivateIPv4([
    high >> 8,
    high & 255,
    low >> 8,
    low & 255,
  ].join('.'));
}

function looksLikeAmbiguousIPv4(host: string): boolean {
  const parts = host.split('.');
  return parts.length > 0 && parts.length <= 4 && parts.every((part) =>
    /^\d+$/.test(part) || /^0[xX][\da-fA-F]+$/.test(part) || /^0[0-7]*$/.test(part),
  );
}

function isCanonicalIPv4(host: string): boolean {
  const parts = host.split('.');
  return parts.length === 4 && parts.every((part) =>
    /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255,
  );
}

/**
 * URL eligible for a sender-side preview. Local/private targets and
 * non-standard ports are excluded before any request is made.
 */
export function safePreviewUrl(raw: string): string | null {
  const normalized = normalizeUrl(raw);
  if (!normalized) return null;
  const url = new URL(normalized);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username || url.password || (url.port && url.port !== '80' && url.port !== '443')) return null;
  const hostname = url.hostname.toLowerCase();
  const plainHost = hostname.replace(/^\[|\]$/g, '');
  const hostWithoutRootDot = plainHost.replace(/\.$/, '');
  if (
    !hostname ||
    hostWithoutRootDot === 'localhost' ||
    hostWithoutRootDot.endsWith('.localhost') ||
    hostWithoutRootDot.endsWith('.local') ||
    hostWithoutRootDot.endsWith('.internal') ||
    hostWithoutRootDot.endsWith('.lan') ||
    hostWithoutRootDot.endsWith('.home.arpa') ||
    hostWithoutRootDot.endsWith('.test') ||
    hostWithoutRootDot.endsWith('.invalid')
  ) return null;
  if (hostWithoutRootDot.includes(':') ? isPrivateIPv6(hostname) : isPrivateIPv4(hostWithoutRootDot)) return null;
  if (looksLikeAmbiguousIPv4(hostWithoutRootDot)) {
    // Canonical IPv4 literals have already been checked above; any remaining
    // numeric-only form is interpreted differently by some URL resolvers.
    if (!isCanonicalIPv4(hostWithoutRootDot)) return null;
  }
  if (!hostWithoutRootDot.includes('.') && !hostWithoutRootDot.includes(':')) return null;
  return normalized;
}

/** Recognise a ZwoSocial link: `https://<our host>/i/<code>` or `zwosocial://i/<code>`. */
export function parseOfficialLink(raw: string, hosts: string[] = officialHosts()): OfficialLink | null {
  const href = normalizeUrl(raw);
  if (!href) return null;
  const url = new URL(href);
  let segments: string[];
  if (url.protocol === APP_SCHEME) {
    // zwosocial://i/abc parses with `i` as the host.
    segments = [url.host, ...url.pathname.split('/')].filter(Boolean);
  } else {
    if (!hosts.includes(url.host.toLowerCase())) return null;
    segments = url.pathname.split('/').filter(Boolean);
  }
  if (segments.length !== 2) return null;
  const type = PREFIXES[segments[0].toLowerCase()];
  const id = decodeURIComponent(segments[1]);
  if (!type || !ID_SHAPE.test(id)) return null;
  return { type, id };
}

/** The public URL for an official link, for sharing. */
export function officialLinkUrl(link: OfficialLink, host = officialHosts()[0]): string {
  const prefix = Object.entries(PREFIXES).find(([, t]) => t === link.type)?.[0] ?? 'u';
  return host ? `https://${host}/${prefix}/${encodeURIComponent(link.id)}` : `zwosocial://${prefix}/${encodeURIComponent(link.id)}`;
}
