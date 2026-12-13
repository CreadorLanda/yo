import { officialHosts } from '@/data/link-policy';

/**
 * Anonymous group invite links (#514): `zwosocial://a/<token>` or
 * `https://<our host>/a/<token>`. The token is the only thing in the link:
 * it says which group, never who shared it.
 */

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

export function anonInviteLink(token: string, host = officialHosts()[0]): string {
  return host ? `https://${host}/a/${token}` : `zwosocial://a/${token}`;
}

/** The token in a pasted link, or a bare token; null for anything else. */
export function anonInviteToken(raw: string, hosts: string[] = officialHosts()): string | null {
  const text = raw.trim();
  if (TOKEN.test(text)) return text;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  let segments: string[];
  if (url.protocol === 'zwosocial:') {
    segments = [url.host, ...url.pathname.split('/')].filter(Boolean);
  } else if (url.protocol === 'https:' && hosts.includes(url.host.toLowerCase())) {
    segments = url.pathname.split('/').filter(Boolean);
  } else {
    return null;
  }
  if (segments.length !== 2 || segments[0] !== 'a') return null;
  return TOKEN.test(segments[1]) ? segments[1] : null;
}
