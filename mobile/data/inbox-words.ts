import type { InboxThreadDTO } from '@/data/api/inbox';
import { getCurrentUser } from '@/data/auth-store';
import { loadDeviceKeys, retiredKeySets } from '@/data/crypto/device-keys';
import { forgetSealed, openWith } from '@/data/crypto/seal';
import { deleteSecret, getSecret, setSecret } from '@/data/db/secrets';

/**
 * The first words of the last message in each conversation on Instagram and
 * Facebook (#337). The server keeps them closed with this phone's key and
 * cannot read them; here they are opened, once each, and kept in the
 * encrypted database so the list is there when the app starts.
 */
export type SealedThread = Omit<InboxThreadDTO, 'text'> & { sealed?: string };

/** Closed → open. The latest used last. */
let words = new Map<string, string>();
let whose: string | null = null;
let ready: Promise<void> | null = null;
let saving: ReturnType<typeof setTimeout> | null = null;

/** More than the list holds, so nothing in it is opened twice. */
const KEPT = 200;
/** Opening takes a moment on a slow phone: the screen gets a turn in between. */
const AT_ONCE = 4;
const place = (id: string) => `inbox.words.${id}`;

function start(): Promise<void> {
  const me = getCurrentUser()?.id ?? '';
  if (whose === me && ready) return ready;
  whose = me;
  words = new Map();
  ready = getSecret(place(me))
    .then((raw) => {
      if (raw && whose === me) words = new Map([...(JSON.parse(raw) as [string, string][]), ...words]);
    })
    // No database in a browser: they are opened again each time.
    .catch(() => {});
  return ready;
}

function save(): void {
  if (saving) return;
  saving = setTimeout(() => {
    saving = null;
    if (whose === null) return;
    words = new Map([...words].slice(-KEPT));
    setSecret(place(whose), JSON.stringify([...words])).catch(() => {});
  }, 1500);
}

/** Null when it was closed for other phones, or before this one had its key. */
export async function openWords(sealed: string): Promise<string | null> {
  await start();
  const known = words.get(sealed);
  if (known !== undefined) {
    words.delete(sealed);
    words.set(sealed, known);
    return known;
  }
  const keys = await loadDeviceKeys();
  if (!keys) return null;
  for (const k of [keys, ...(await retiredKeySets())]) {
    const text = openWith(sealed, k.identityPublic, k.identitySecret);
    if (text === null) continue;
    words.set(sealed, text);
    save();
    return text;
  }
  return null;
}

export async function withWords({ sealed, ...thread }: SealedThread): Promise<InboxThreadDTO> {
  return { ...thread, text: (sealed && (await openWords(sealed).catch(() => null))) || '' };
}

export async function allWithWords(threads: SealedThread[]): Promise<InboxThreadDTO[]> {
  const out: InboxThreadDTO[] = [];
  for (const thread of threads) {
    const fresh = !!thread.sealed && !words.has(thread.sealed);
    out.push(await withWords(thread));
    if (fresh && out.length % AT_ONCE === 0) await new Promise((done) => setTimeout(done, 0));
  }
  return out;
}

/** Nothing of it stays for whoever signs in next. */
export function forgetWords(): void {
  if (saving) clearTimeout(saving);
  saving = null;
  if (whose !== null) deleteSecret(place(whose)).catch(() => {});
  words = new Map();
  whose = null;
  ready = null;
  forgetSealed();
}
