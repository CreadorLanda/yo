import { expect, mock, test } from 'bun:test';

mock.module('expo-secure-store', () => ({}));

test('each thing that goes wrong in a sign-up is said by its cause, and in both languages (#813)', async () => {
  const { ApiError } = await import('@/data/api/client');
  const { looksLikeEmail, signupError } = await import('@/data/signup-errors');
  const en = (await import('@/i18n/locales/en')).default as Record<string, unknown>;
  const pt = (await import('@/i18n/locales/pt')).default as Record<string, unknown>;
  const words = (all: Record<string, unknown>, key: string) => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], all);
  const say = (err: unknown) => signupError(err, 'auth.verify.failed');
  const server = (status: number, code: string, data: Record<string, unknown> = {}) => new ApiError(status, code, code, data);
  const cases: [unknown, string][] = [
    [new TypeError('Network request failed'), 'auth.errors.offline'],
    [new Error('something of ours'), 'auth.verify.failed'],
    [server(500, 'internal_error'), 'auth.verify.failed'],
    [server(429, 'http_429'), 'auth.phone.rate_limited'],
    [server(429, 'rate_limited'), 'auth.phone.rate_limited'],
    [server(429, 'pin_locked'), 'auth.errors.pin_locked'],
    [server(401, 'invalid_code'), 'auth.verify.invalid'],
    [server(401, 'pin_pending_expired'), 'account_pin.pending_expired'],
    [server(403, 'login_blocked'), 'auth.errors.blocked'],
    [server(409, 'credential_unavailable'), 'auth.errors.email_taken'],
    [server(409, 'username_taken'), 'auth.username.error_taken'],
    [server(422, 'verification_expired'), 'auth.email.invalid'],
    [server(422, 'verification_attempts_exceeded'), 'auth.errors.too_many_codes'],
    [server(503, 'verification_delivery_unavailable'), 'auth.errors.not_sent'],
  ];
  for (const [err, key] of cases) {
    expect(say(err).key).toBe(key);
    expect(typeof words(en, key)).toBe('string');
    expect(typeof words(pt, key)).toBe('string');
  }
  expect(say(server(429, 'rate_limited', { scope: 'network', retry_after: 130 }))).toEqual({ key: 'auth.errors.busy_network', minutes: 3 });
  expect([' ana@zwo.ao ', 'ana', 'ana@zwo', 'a b@zwo.ao'].map(looksLikeEmail)).toEqual([true, false, false, false]);
});
