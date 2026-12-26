import { ApiError } from '@/data/api/client';
import { getMine } from '@/data/api/creators';
import { isCreationId } from '@/data/creations/model';
import { readNote, writeNote } from '@/data/creations/notes';
import { sendPackage, type SentPackage } from '@/data/creations/send-package';
import type { Hold } from '@/data/creations/sitting';
import { releaseAfter, type Files } from '@/data/creations/theme-package';

const TRIES = 4;
const NAMES_MOST = 30;

/** A name of this creator that nothing of theirs has yet: alike names of two things would make them one, and the second would take the place of the first. */
async function freeName(idOf: (again: number) => string | null): Promise<{ id: string } | { why: 'away' | 'taken' | 'wrong' }> {
  for (let again = 0; again < NAMES_MOST; again++) {
    const id = idOf(again);
    if (!id) return { why: 'wrong' };
    try {
      await getMine(id);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return { id };
      return { why: e instanceof ApiError && e.status < 500 ? 'wrong' : 'away' };
    }
  }
  return { why: 'taken' };
}

type Named = {
  /** What it is on this phone, whatever it is called. */
  of: string;
  /** What it was called the last time. */
  before: { id: string; release: string } | null;
  /** The name to try, and another one each time that it is taken. */
  idOf: (again: number) => string | null;
  files: (id: string, release: string) => Files;
  /** Whose it is. Nothing of it is written down for somebody else. */
  held: Hold;
};

/** Sends what was made on the phone under a name that nothing else has. */
export async function sendNamed({ of, before, idOf, files, held }: Named, onProgress: (done: number) => void): Promise<(SentPackage & { ok: false }) | (SentPackage & { ok: true; id: string; release: string })> {
  const note = `naming:${of}`;
  const tried = readNote(note);
  let id = before?.id ?? (isCreationId(tried) ? tried : null);
  let release = releaseAfter(before?.release);
  for (let again = 0; again < TRIES; again++) {
    if (!id) {
      const free = await freeName(idOf);
      if (held.aborted) break;
      if ('why' in free) return { ok: false, why: free.why };
      id = free.id;
    }
    // Written down before it goes: if the answer is lost on the way, the next try is of the same one and not of another.
    if (!before) writeNote(note, id);
    const sent = await sendPackage(files(id, release), { onProgress });
    if (held.aborted) break;
    if (sent.ok) {
      writeNote(note, null);
      return { ...sent, id, release };
    }
    if (sent.why === 'low' && sent.last) release = releaseAfter(sent.last);
    else if (sent.why === 'taken' && !before) id = null;
    else {
      // Nothing of it stayed there, and its name can change with what they write next.
      if (sent.why !== 'away') writeNote(note, null);
      return sent;
    }
  }
  return { ok: false, why: held.aborted ? 'away' : 'taken' };
}
