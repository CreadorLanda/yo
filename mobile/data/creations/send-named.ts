import { sendPackage, type SentPackage } from '@/data/creations/send-package';
import { releaseAfter, type Files } from '@/data/creations/theme-package';

const TRIES = 5;

/**
 * Sends what was made on the phone under a name that nobody else has for it.
 * `before`: what it was called the last time. `idOf`: the name to try, and another
 * one each time that it is taken.
 */
export async function sendNamed(
  { before, idOf, files }: { before: { id: string; release: string } | null; idOf: (again: number) => string | null; files: (id: string, release: string) => Files },
  onProgress: (done: number) => void,
): Promise<(SentPackage & { ok: false }) | (SentPackage & { ok: true; id: string; release: string })> {
  let release = releaseAfter(before?.release);
  for (let again = 0; again < TRIES; again++) {
    const id = before?.id ?? idOf(again);
    if (!id) return { ok: false, why: 'wrong' };
    const sent = await sendPackage(files(id, release), { onProgress });
    if (sent.ok) return { ...sent, id, release };
    // Sent before from another phone, or the name is of something of somebody else.
    if (sent.why === 'low' && sent.last) release = releaseAfter(sent.last);
    else if (sent.why !== 'taken' || before) return sent;
  }
  return { ok: false, why: 'taken' };
}
