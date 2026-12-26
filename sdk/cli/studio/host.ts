import type { Finger, Patch, Saved, StudioState, Word } from '../src/studio/protocol.ts';
import { store } from './store.ts';

/** What the command line knows: the project, its last package, and what is wrong with it. */
export const host = store<StudioState & { here: boolean }>({
  here: false,
  lang: 'pt',
  version: '',
  project: { name: '', root: '', how: 'folder', kind: 'game', manifest: '' },
  manifest: null,
  round: null,
  worlds: [],
  models: [],
  hangs: false,
  busy: true,
  problems: [],
  findings: null,
  formats: null,
  pages: 0,
  saved: null,
  phones: null,
  account: null,
  login: null,
  device: null,
  sending: null,
});

const words = new Set<(word: Word) => void>();
export function hearWords(ear: (word: Word) => void): () => void {
  words.add(ear);
  return () => words.delete(ear);
}

/** Stays connected: when `zwo dev` is stopped and run again, the page goes on from where it was. */
export function connect(): Promise<void> {
  return new Promise((ready) => {
    const events = new EventSource('/events');
    const read =
      <T>(f: (data: T) => void) =>
      (e: MessageEvent<string>) =>
        f(JSON.parse(e.data) as T);
    events.addEventListener(
      'all',
      read<StudioState>((all) => {
        // Another version of the Studio needs its own page.
        const { version } = host.get();
        if (version && version !== all.version) return location.reload();
        host.set({ ...all, here: true });
        ready();
      }),
    );
    events.addEventListener(
      'patch',
      read<Patch>((more) => host.set(more)),
    );
    events.addEventListener(
      'word',
      read<Word>((word) => words.forEach((ear) => ear(word))),
    );
    events.onerror = () => host.set({ here: false });
  });
}

export class Refused extends Error {
  constructor(
    message: string,
    readonly why?: string,
    readonly next?: string,
    readonly id?: string,
  ) {
    super(message);
  }
}

/** Asks the command line to do something, and brings back what it answers. */
export async function ask<T = Record<string, unknown>>(action: string, given: object = {}): Promise<T> {
  const res = await fetch(`/do/${action}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-zwo': 'studio' },
    body: JSON.stringify(given),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: { message: string; why?: string; next?: string; id?: string } };
  if (!res.ok) throw new Refused(body.error?.message ?? `${action}: ${res.status}`, body.error?.why, body.error?.next, body.error?.id);
  return body as T;
}

/** Keeps something for the next time this project is opened. Several changes close together are written once. */
let saving: ReturnType<typeof setTimeout> | undefined;
const kept: Saved = {};
export function keep(name: string, value: unknown): void {
  kept[name] = value;
  clearTimeout(saving);
  saving = setTimeout(() => void ask('keep', { saved: { ...host.get().saved, ...kept } }).catch(() => {}), 400);
}

/**
 * The command line opened this window and can touch it as a hand does. The way in
 * is a function that only it can put here, so another tab of the same Studio
 * does not have it.
 */
type Hands = { zwoHands?: (said: string) => void };
export const hands = store<{ here: boolean }>({ here: false });
const looks = () => hands.set({ here: typeof (window as Hands).zwoHands === 'function' });
looks();
addEventListener('zwo:hands', looks);
export const touch = (finger: Finger): void => (window as Hands).zwoHands?.(JSON.stringify(finger));
/** Makes the processor of one phone, by the host its page comes from, so many times slower. */
export const slowDown = (at: string, rate: number): void => (window as Hands).zwoHands?.(JSON.stringify({ type: 'slow', host: at, rate }));
