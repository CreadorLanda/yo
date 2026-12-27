/**
 * What a URL is, before anything opens it (#348, #349).
 *
 * Pure, so the rules can be tested without a device: which URLs may open at
 * all, and which ones are ZwoSocial's own links — those never reach a
 * browser; they open a native modal instead.
 */

import { HANDLE, isCreationId } from '@/data/creations/model';

export type OfficialLinkType =
  | 'invite' | 'channel' | 'profile' | 'bot' | 'live' | 'post' | 'story'
  /** What people make for Zwo (docs/tech/creators.md, 4.5), all under `/z`: the gallery, one of them, whoever made it, and three codes for whoever makes or tests. */
  | 'gallery' | 'creation' | 'maker' | 'computer' | 'session' | 'trial';

export type OfficialLink = {
  type: OfficialLinkType;
  id: string;
  /** On a bot link (`/b/<username>?connect=github`): the account the bot asks to use (#340). */
  connect?: string;
};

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

/** What people make has one prefix, and says after it what it is. */
const MADE = 'z';
/** The list of all of it, for whoever reads it with a program. */
const MADE_INDEX = 'index.json';
const MADE_CODES: Record<string, OfficialLinkType> = { login: 'computer', dev: 'session', test: 'trial' };

const ID_SHAPE = /^[A-Za-z0-9_-]{2,64}$/;
const TOOLKIT_SHAPE = /^[a-z0-9_-]{2,32}$/;

/**
 * The hosts our links live on. The public link host comes from the build
 * (EXPO_PUBLIC_LINK_HOST, zwosocial.com in release builds) and comes first,
 * so it is the one shared links use. Its www. form and the API's host are
 * still read, so a link someone typed with www, or one shared before the
 * domain moved, keeps opening.
 */
export function officialHosts(env: { linkHost?: string; apiUrl?: string } = defaultEnv()): string[] {
  const hosts = new Set<string>();
  if (env.linkHost) {
    const host = env.linkHost.trim().toLowerCase();
    hosts.add(host);
    if (host && !host.startsWith('www.')) hosts.add(`www.${host}`);
  }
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
  if (segments[0]?.toLowerCase() === MADE) return parseMade(segments.slice(1));
  if (segments.length !== 2) return null;
  const type = PREFIXES[segments[0].toLowerCase()];
  const id = decoded(segments[1]);
  if (!type || !ID_SHAPE.test(id)) return null;
  const connect = type === 'bot' ? url.searchParams.get('connect') : null;
  return { type, id, ...(connect && TOOLKIT_SHAPE.test(connect) ? { connect } : {}) };
}

/** Somebody wrote it: it may not be percent-encoded as it should. */
function decoded(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return '';
  }
}

/** `/z/ao.exemplo.corrida`, `/z/@exemplo`, `/z/login/K7QD-93FM`, `/z/dev/<session>`, `/z/test/<code>`. */
function parseMade(parts: string[]): OfficialLink | null {
  const [first = '', second] = parts.map(decoded);
  if (parts.length === 2) {
    const type = MADE_CODES[first.toLowerCase()];
    return type && ID_SHAPE.test(second) ? { type, id: second } : null;
  }
  // The way back from the page on the web that shows all of it.
  if (!parts.length) return { type: 'gallery', id: '' };
  if (parts.length !== 1) return null;
  if (first.startsWith('@')) {
    const handle = first.slice(1).toLowerCase();
    return HANDLE.test(handle) ? { type: 'maker', id: handle } : null;
  }
  const id = first.toLowerCase();
  return isCreationId(id) && !(id in MADE_CODES) && id !== MADE_INDEX ? { type: 'creation', id } : null;
}

function pathOf({ type, id }: OfficialLink): string {
  if (type === 'gallery') return MADE;
  if (type === 'maker') return `${MADE}/@${encodeURIComponent(id)}`;
  if (type === 'creation') return `${MADE}/${encodeURIComponent(id)}`;
  const word = Object.entries(MADE_CODES).find(([, t]) => t === type)?.[0];
  if (word) return `${MADE}/${word}/${encodeURIComponent(id)}`;
  return `${Object.entries(PREFIXES).find(([, t]) => t === type)?.[0] ?? 'u'}/${encodeURIComponent(id)}`;
}

/** The public URL for an official link, for sharing. */
export function officialLinkUrl(link: OfficialLink, host = officialHosts()[0]): string {
  return host ? `https://${host}/${pathOf(link)}` : `zwosocial://${pathOf(link)}`;
}

const OFFICIAL_IN_TEXT = /(?:https?:\/\/|zwosocial:\/\/)[^\s<>"']+|\b[a-z0-9.-]+\.[a-z]{2,}\/(?:z\/[@A-Za-z0-9_./-]+|[a-y]\/[A-Za-z0-9_-]+)/gi;

/**
 * The first official link of one type in a message's text, with the raw URL
 * as written, or null. Trailing punctuation is not part of it.
 */
export function findOfficialLink(
  text: string,
  type: OfficialLinkType,
  hosts: string[] = officialHosts(),
): (OfficialLink & { url: string }) | null {
  for (const m of text.matchAll(OFFICIAL_IN_TEXT)) {
    const url = m[0].replace(/[.,;:!?)\]}'"»]+$/, '');
    const link = parseOfficialLink(url, hosts);
    if (link?.type === type) return { ...link, url };
  }
  return null;
}
