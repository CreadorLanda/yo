import { b64urlToBytes, utf8Decode } from '@/data/crypto/encoding';

/**
 * Whether a JWT is past its `exp`, or will be within `marginMs`. One that
 * cannot be read counts as valid: the server decides, as before.
 */
export function tokenExpired(token: string, now = Date.now(), marginMs = 10_000): boolean {
  try {
    const { exp } = JSON.parse(utf8Decode(b64urlToBytes(token.split('.')[1]))) as { exp?: number };
    return typeof exp === 'number' && exp * 1000 - marginMs <= now;
  } catch {
    return false;
  }
}
