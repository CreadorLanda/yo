import { closeSync, openSync, readSync } from 'node:fs';
import { Api, Refused, Unreached } from './api.ts';
import { objectOf, readFindings, readMine, readVersion, type Version } from './creations.ts';
import { treeHash, type Package, type Packed } from './files.ts';
import type { Finding } from './types.ts';

export type Channel = 'public' | 'beta' | 'dev';
export type Sending = {
  /** `asks`: what the server lacks. `sends`: on its way. `checks`: the server looks at it. */
  step: 'asks' | 'sends' | 'checks';
  /** Bytes of what the server did not have. */
  sent: number;
  total: number;
  /** The line fell, and it is being tried again. */
  waits: boolean;
};
/** An upload that was begun, so that whoever stops in the middle goes on from there. */
export type Begun = { api: string; id: string; key: string };
export type Memory = { get(): Begun | null; set(it: Begun | null): void };

/** The server looked at it and does not take it. */
export class NotTaken extends Error {
  constructor(readonly findings: Finding[]) {
    super('refused');
  }
}
/** A file changed while it was on its way. */
export class Changed extends Error {
  constructor(readonly path: string) {
    super(path);
  }
}

const AT_ONCE = 6;
const TRIES = 9;
const LEAST = 64 * 1024;
const FIRST = 256 * 1024;
/** A block takes about this long, on a slow line and on a quick one: what is seen of it moves, and a break costs little. */
const QUICK = 700;
const SLOW = 3000;
const BLOCK_WITHIN = 10 * 60_000;
const CHECK_WITHIN = 6 * 60_000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A piece of a file, without holding all of it: a game may have a hundred megabytes. */
function piece(f: Packed, from: number, long: number): Uint8Array {
  if (!f.from) return f.read().subarray(from, from + long);
  const file = openSync(f.from, 'r');
  try {
    const out = new Uint8Array(Math.min(long, f.size - from));
    let got = 0;
    while (got < out.length) {
      const n = readSync(file, out, got, out.length - got, from + got);
      if (!n) throw new Changed(f.path);
      got += n;
    }
    return out;
  } finally {
    closeSync(file);
  }
}

/** Sends one file from where the server has it, and goes on after the line falls. */
async function sendFile(api: Api, id: string, f: Packed, { most, moved, waits }: { most: number; moved: (n: number) => void; waits: (yes: boolean) => void }): Promise<void> {
  let at = 0;
  let long = Math.min(FIRST, most);
  let failed = 0;
  let waiting = false;
  const waitsNow = (yes: boolean) => {
    if (yes !== waiting) waits((waiting = yes));
  };
  while (at < f.size) {
    const began = Date.now();
    try {
      const { body } = await api.ask('PUT', `/creators/uploads/${id}/files/${f.sha256}?offset=${at}`, { bytes: piece(f, at, long), within: BLOCK_WITHIN });
      const received = Number(objectOf(body).received);
      if (!Number.isFinite(received) || received < 0) throw new Unreached('no answer to a block');
      moved(received - at);
      at = received;
      waitsNow(false);
      failed = 0;
      const took = Date.now() - began;
      long = took < QUICK ? Math.min(most, long * 2) : took > SLOW ? Math.max(LEAST, long / 2) : long;
    } catch (e) {
      if (e instanceof Refused && e.word === 'offset') {
        // It has another part of it than this side thought. It is right.
        const received = Math.min(f.size, Math.max(0, Number(e.body.received) || 0));
        if (received <= at && ++failed >= TRIES) throw e;
        // Less than it said before: it may be putting the whole file away at this very moment.
        if (received < at && failed < 4) {
          await wait(250 * failed);
          continue;
        }
        moved(received - at);
        at = received;
        continue;
      }
      if (e instanceof Refused && e.status === 422) throw new Changed(f.path);
      const again = e instanceof Unreached || (e instanceof Refused && (e.status === 429 || e.status >= 500) && e.status !== 507);
      if (!again || ++failed >= TRIES) throw e;
      waitsNow(true);
      long = Math.max(LEAST, long / 4);
      await wait(e instanceof Refused && e.after ? Math.min(60_000, e.after) : Math.min(15_000, 400 * 2 ** failed));
    }
  }
}

/**
 * Sends a package: only what the server does not have, several files at once.
 * What it answers is the version as it was kept, or it throws `NotTaken`.
 */
export async function send(
  api: Api,
  files: Package,
  { creation, channel, notes, session, memory, told = () => {} }: { creation: string; channel: Channel; notes?: string; session?: string; memory?: Memory; told?: (s: Sending) => void },
): Promise<{ version: Version; findings: Finding[] }> {
  const hash = treeHash(files.values());
  const key = `${channel}\0${hash}\0${notes ?? ''}\0${session ?? ''}`;
  const byHash = new Map([...files.values()].map((f) => [f.sha256, f]));
  /** What was sent of a creation. A server that does not answer is not one that has none. */
  const versionsOf = async (id: string): Promise<Version[]> => {
    try {
      return readMine(await api.get(`/creators/creations/${encodeURIComponent(id)}`))?.versions ?? [];
    } catch (e) {
      if (e instanceof Refused && e.status === 404) return [];
      throw e;
    }
  };
  const now: Sending = { step: 'asks', sent: 0, total: 0, waits: false };
  const tell = (more: Partial<Sending>) => told(Object.assign(now, more));

  /** `lost`: it may have been finished already, by somebody who never heard the answer. */
  const finish = async (id: string, lost: boolean) => {
    tell({ step: 'checks' });
    for (let n = 1; ; n++) {
      try {
        const { body } = await api.ask('POST', `/creators/uploads/${id}/complete`, { body: {}, within: CHECK_WITHIN });
        memory?.set(null);
        const said = objectOf(body);
        const version = readVersion(said.version);
        if (!version) throw new Refused(502, '', said, null);
        return { version, findings: readFindings(said.findings) };
      } catch (e) {
        const busy = e instanceof Refused && e.word === 'busy';
        if (lost && e instanceof Refused && (e.status === 404 || e.status === 410)) {
          const version = (await versionsOf(creation)).find((v) => v.hash === hash && v.channel === channel);
          if (!version) throw e;
          memory?.set(null);
          return { version, findings: [] };
        }
        if (n >= TRIES || !(e instanceof Unreached || busy)) throw e;
        lost ||= !busy;
        await wait(Math.min(5000, 400 * 2 ** n));
      }
    }
  };
  /** What an upload still lacks, or null when it is no longer there. */
  const lacks = async (id: string, lost = false): Promise<{ missing: string[] } | { done: Awaited<ReturnType<typeof finish>> } | null> => {
    try {
      return { done: await finish(id, lost) };
    } catch (e) {
      if (e instanceof Refused && e.word === 'incomplete' && Array.isArray(e.body.missing)) return { missing: e.body.missing.filter((h): h is string => typeof h === 'string') };
      if (e instanceof Refused && e.word === 'refused') {
        memory?.set(null);
        throw new NotTaken(readFindings(e.body.findings));
      }
      if (e instanceof Refused && (e.status === 404 || e.status === 410)) return null;
      throw e;
    }
  };

  tell({});
  let most = 8 * 1024 * 1024;
  let id = '';
  let missing: string[] = [];
  const begin = async () => {
    const list = [...files.values()].map(({ path, sha256, size }) => ({ path, sha256, size }));
    const said = objectOf(await api.post('/creators/uploads', { channel, files: list, ...(notes ? { notes } : {}), ...(session ? { session } : {}) }, { tries: 4 }));
    id = String(said.id);
    missing = Array.isArray(said.missing) ? said.missing.filter((h): h is string => typeof h === 'string') : [];
    most = Math.min(most, Math.max(LEAST, Number(said.block) || most));
    memory?.set({ api: api.base, id, key });
  };
  const was = memory?.get();
  if (was && was.api === api.base && was.key === key) {
    const left = await lacks(was.id, true);
    if (left && 'done' in left) return left.done;
    if (left) [id, missing] = [was.id, left.missing];
  }
  if (!id) await begin();

  for (let round = 0; ; round++) {
    const queue = missing.map((h) => byHash.get(h)).filter((f): f is Packed => !!f);
    tell({ step: 'sends', sent: 0, total: queue.reduce((n, f) => n + f.size, 0), waits: false });
    // The large ones first, so that no single one is left for the end.
    const next = queue.sort((a, b) => b.size - a.size).values();
    let waiting = 0;
    const work = async () => {
      for (const f of next)
        await sendFile(api, id, f, {
          most,
          moved: (n) => tell({ sent: now.sent + n }),
          waits: (yes) => tell({ waits: (waiting += yes ? 1 : -1) > 0 }),
        });
    };
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, work));
    const left = await lacks(id);
    if (left && 'done' in left) return left.done;
    if (round >= 2) throw new Refused(409, 'incomplete', {}, null);
    if (left) missing = left.missing;
    else await begin();
  }
}
