import { ApiError } from './api/client';
import { isNetworkError } from './connection';

/**
 * What went wrong while somebody signs up or in, by the key of its words. They
 * were all told the same, that the code was wrong or the connection was, and
 * tried again what could not work (#813).
 */
export function signupError(err: unknown, otherwise: string): { key: string; minutes?: number } {
  if (!(err instanceof ApiError)) return { key: isNetworkError(err) ? 'auth.errors.offline' : otherwise };
  if (err.status === 429) {
    if (err.code === 'pin_locked') return { key: 'auth.errors.pin_locked' };
    const wait = Number(err.data?.retry_after);
    return err.data?.scope === 'network' && wait > 0
      ? { key: 'auth.errors.busy_network', minutes: Math.max(1, Math.ceil(wait / 60)) }
      : { key: 'auth.phone.rate_limited' };
  }
  return { key: BY_CODE[err.code] ?? otherwise };
}

const BY_CODE: Record<string, string> = {
  invalid_code: 'auth.verify.invalid',
  code_expired: 'auth.verify.invalid',
  verification_invalid: 'auth.email.invalid',
  verification_expired: 'auth.email.invalid',
  verification_attempts_exceeded: 'auth.errors.too_many_codes',
  verification_delivery_unavailable: 'auth.errors.not_sent',
  credential_unavailable: 'auth.errors.email_taken',
  invalid_credential: 'auth.errors.email_invalid',
  login_blocked: 'auth.errors.blocked',
  invalid_pin: 'account_pin.login_wrong',
  pin_pending_expired: 'account_pin.pending_expired',
  username_taken: 'auth.username.error_taken',
  username_invalid: 'auth.username.error_invalid',
};

export const looksLikeEmail = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
