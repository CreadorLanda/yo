import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

import { beginUpload, completeUpload, putBlock, type FileSent } from '@/data/api/creators';
import { ApiError } from '@/data/api/client';
import { isRaw, RELEASE } from '@/data/creations/model';
import { holdAccount, type Hold } from '@/data/creations/sitting';
import { readFinding, readVersion, type Finding, type MyVersion } from '@/data/creations/studio-model';

/**
 * Sends a package that was made on the phone, as the command line sends one
 * from a computer (docs/tech/creators.md, section 4.3): only what the server
 * does not have yet, in blocks, going on from where a bad network left it. It
 * goes as whoever began it, and stops when they sign out.
 */
export type SentPackage =
  | { ok: true; version: MyVersion; findings: Finding[] }
  /** The checks said no, and why. */
  | { ok: false; why: 'refused'; findings: Finding[] }
  /** `low`: one that is as new or newer was sent already, and it is `last`. */
  | { ok: false; why: 'low'; last: string }
  | { ok: false; why: 'taken' | 'closed' | 'many' | 'off' | 'away' | 'wrong' };

type Api = { beginUpload: typeof beginUpload; putBlock: typeof putBlock; completeUpload: typeof completeUpload };
const SERVER: Api = { beginUpload, putBlock, completeUpload };

const WHY: Record<string, 'taken' | 'closed' | 'many' | 'off'> = { id_taken: 'taken', kind_changed: 'taken', creator_closed: 'closed', not_creator: 'closed', too_many: 'many', rate_limited: 'many', switched_off: 'off' };
const TRIES = 4;
const BLOCK = 1 << 20;

/** Asked again after a silence, a little longer each time. What the server answers is an answer. */
async function patiently<T>(ask: () => Promise<T>, wait: (ms: number) => Promise<void>, held: Hold): Promise<T> {
  for (let i = 1; ; i++) {
    if (held.aborted) throw new Error('signed out');
    try {
      return await ask();
    } catch (e) {
      if (e instanceof ApiError && e.status < 500) throw e;
      if (i >= TRIES) throw e;
      await wait(600 * 2 ** i);
    }
  }
}

export async function sendPackage(
  files: ReadonlyMap<string, Uint8Array>,
  { channel = 'public', notes, onProgress }: { channel?: 'public' | 'beta'; notes?: string; /** From 0 to 1. */ onProgress?: (done: number) => void } = {},
  { api = SERVER, wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)) }: { api?: Api; wait?: (ms: number) => Promise<void> } = {},
): Promise<SentPackage> {
  const held = holdAccount();
  const asks = <T,>(ask: () => Promise<T>) => patiently(ask, wait, held);
  const known = new Map<string, Uint8Array>();
  const list: FileSent[] = [...files].map(([path, bytes]) => {
    const hash = bytesToHex(sha256(bytes));
    known.set(hash, bytes);
    return { path, sha256: hash, size: bytes.length };
  });
  const send = async (upload: string, missing: unknown, block: number) => {
    const wanted = (Array.isArray(missing) ? missing : []).flatMap((h) => (typeof h === 'string' && known.has(h) ? [[h, known.get(h)!] as const] : []));
    const all = wanted.reduce((n, [, bytes]) => n + bytes.length, 0) || 1;
    let before = 0;
    for (const [hash, bytes] of wanted) {
      let at = 0;
      let lost = 0;
      do {
        try {
          await asks(() => api.putBlock(upload, hash, at, bytes.subarray(at, at + block)));
          at = Math.min(bytes.length, at + block);
        } catch (e) {
          // It has another part of it than was thought, after an answer that never came.
          const has = e instanceof ApiError && e.code === 'offset' ? e.data?.received : undefined;
          if (typeof has !== 'number' || has < 0 || has > bytes.length || ++lost > TRIES) throw e;
          at = has;
        }
        onProgress?.((before + at) / all);
      } while (at < bytes.length);
      before += bytes.length;
    }
  };
  try {
    const begun = await asks(() => api.beginUpload({ channel, files: list, ...(notes ? { notes } : {}) }));
    if (!isRaw(begun) || typeof begun.id !== 'string') return { ok: false, why: 'wrong' };
    const { id } = begun;
    const block = Math.max(1, Math.min(BLOCK, typeof begun.block === 'number' ? begun.block : BLOCK));
    await send(id, begun.missing, block);
    let done: unknown;
    try {
      done = await asks(() => api.completeUpload(id));
    } catch (e) {
      if (!(e instanceof ApiError) || e.code !== 'incomplete') throw e;
      await send(id, e.data?.missing, block);
      done = await asks(() => api.completeUpload(id));
    }
    const version = isRaw(done) ? readVersion(done.version) : null;
    onProgress?.(1);
    return version ? { ok: true, version, findings: found(isRaw(done) ? done.findings : null) } : { ok: false, why: 'wrong' };
  } catch (e) {
    if (!(e instanceof ApiError)) return { ok: false, why: 'away' };
    if (e.code === 'refused') return { ok: false, why: 'refused', findings: found(e.data?.findings) };
    if (e.code === 'release_too_low') {
      const last = e.data?.last;
      return { ok: false, why: 'low', last: typeof last === 'string' && RELEASE.test(last) ? last : '' };
    }
    return { ok: false, why: WHY[e.code] ?? (e.status >= 500 ? 'away' : 'wrong') };
  }
}

const found = (raw: unknown): Finding[] => (Array.isArray(raw) ? raw.slice(0, 200).flatMap((f) => readFinding(f) ?? []) : []);
