import { getCurrentUser } from './auth-store';
import { getSecret, setSecret } from './db/secrets';

/**
 * The key of each imported conversation (#771), by import id.
 *
 * Kept with the other keys of this account and carried by the PIN key backup:
 * on a new phone, that backup is what opens the copies the server has.
 */
let held: { account: string; keys: Record<string, string> } | null = null;

const account = () => getCurrentUser()?.id ?? 'anon';
const slot = () => `imports.keys.v1.${account()}`;

export async function loadImportKeys(): Promise<Record<string, string>> {
  if (held?.account === account()) return held.keys;
  let keys: Record<string, string> = {};
  try {
    const raw = await getSecret(slot());
    if (raw) keys = JSON.parse(raw) as Record<string, string>;
  } catch {
    // No secure storage, as in a browser: they last while the page is open.
  }
  held = { account: account(), keys };
  return keys;
}

async function store(keys: Record<string, string>): Promise<void> {
  held = { account: account(), keys };
  await setSecret(slot(), JSON.stringify(keys)).catch(() => {});
}

export async function addImportKeys(more: Record<string, string>): Promise<void> {
  const fresh = Object.entries(more).filter(([id, k]) => typeof id === 'string' && typeof k === 'string');
  if (!fresh.length) return;
  await store({ ...(await loadImportKeys()), ...Object.fromEntries(fresh) });
}

export async function dropImportKey(id: string): Promise<void> {
  const { [id]: gone, ...rest } = await loadImportKeys();
  if (gone) await store(rest);
}

export function forgetImportKeys(): void {
  held = null;
}
