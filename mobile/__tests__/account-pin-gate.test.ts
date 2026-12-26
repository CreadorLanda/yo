import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test';

const store = new Map<string, string>();
mock.module('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK: 0,
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  WHEN_UNLOCKED: 5,
  getItemAsync: async (k: string) => store.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void store.set(k, v),
  deleteItemAsync: async (k: string) => void store.delete(k),
}));
mock.module('@/i18n', () => ({ t: (key: string) => key }));

const { withAccountPin } = await import('@/data/account-pin-gate');
const { deleteKeyBackup, setupKeyBackup } = await import('@/data/api/key-backup');
const { setSession } = await import('@/data/auth-store');
const { openDialog, resetDialogs, takeRefusal } = await import('@/data/dialog-store');

/** The server of #760: deleting or replacing a backup needs the account PIN. */
const realFetch = globalThis.fetch;
let accountPin: string | null;
let locked = false;
let wrong = 0;
let refreshes = 0;
let deleted = false;

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

beforeEach(async () => {
  store.clear();
  accountPin = '123456';
  locked = false;
  wrong = 0;
  refreshes = 0;
  deleted = false;
  await setSession({ id: 'ana', username: 'ana' } as never, { access_token: 'a1', refresh_token: 'r1' } as never);
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (String(url).endsWith('/api/auth/refresh')) {
      refreshes += 1;
      return json(200, { tokens: { access_token: 'a2', refresh_token: 'r2' } });
    }
    const given = (init?.headers as Record<string, string>)['X-Account-Pin'] ?? '';
    if (accountPin) {
      if (locked) return json(429, { error: 'pin_locked' });
      if (given !== accountPin) {
        // As verifyAccountPin does: what is not a PIN at all is not an attempt.
        if (/^\d{6,12}$/.test(given)) wrong += 1;
        return json(401, { error: 'invalid_pin' });
      }
    }
    if (init?.method === 'POST') return json(200, { server_key: 'share' });
    deleted = true;
    return new Response(null, { status: 204 });
  }) as never;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  resetDialogs();
});

const settled = () => new Promise((r) => setTimeout(r, 5));

describe('what needs the account PIN', () => {
  test('goes straight through when the account has none', async () => {
    accountPin = null;
    expect(await withAccountPin(deleteKeyBackup)).toEqual({ value: undefined } as never);
    expect(openDialog()).toBeNull();
    expect(deleted).toBe(true);
  });

  test('is asked for, and sent with the request', async () => {
    const done = withAccountPin(deleteKeyBackup);
    await settled();
    expect(openDialog()?.input?.secure).toBe(true);
    expect(deleted).toBe(false);
    expect(await openDialog()!.input!.onSubmit('123456')).toBe(true);
    expect(await done).not.toBeNull();
    expect(deleted).toBe(true);
  });

  test('replacing a backup gets its server share the same way', async () => {
    const req = { salt: 's', kdf: 'k', auth_key: 'a', write_token: 'w' };
    const done = withAccountPin((pin) => setupKeyBackup(req, pin));
    await settled();
    await openDialog()!.input!.onSubmit('123456');
    expect(await done).toEqual({ value: { server_key: 'share' } });
  });

  test('a wrong one says so, counts once and leaves the session alone', async () => {
    void withAccountPin(deleteKeyBackup);
    await settled();
    const prompt = openDialog()!;
    expect(await prompt.input!.onSubmit('654321')).toBe(false);
    expect(takeRefusal(prompt.id)).toBe('account_pin.login_wrong');
    expect(wrong).toBe(1);
    expect(refreshes).toBe(0);
    expect(deleted).toBe(false);
  });

  test('too many wrong ones are told apart from a wrong one', async () => {
    void withAccountPin(deleteKeyBackup);
    await settled();
    locked = true;
    const prompt = openDialog()!;
    expect(await prompt.input!.onSubmit('123456')).toBe(false);
    expect(takeRefusal(prompt.id)).toBe('auth.phone.rate_limited');
  });

  test('giving up changes nothing', async () => {
    const done = withAccountPin(deleteKeyBackup);
    await settled();
    openDialog()!.buttons.find((b) => b.style === 'cancel')!.onPress!();
    expect(await done).toBeNull();
    expect(deleted).toBe(false);
  });

  test('any other failure is not a question about the PIN', async () => {
    globalThis.fetch = (async () => json(503, { error: 'backup_unavailable' })) as never;
    await expect(withAccountPin(deleteKeyBackup)).rejects.toThrow();
    expect(openDialog()).toBeNull();
  });
});
