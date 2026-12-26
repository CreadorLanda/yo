import { AppState } from 'react-native';

import { forgetAge } from '@/data/creations/age-store';
import { resetQuestions } from '@/data/creations/asking';
import { forgetDevMode } from '@/data/creations/dev-mode';
import { resetGallery } from '@/data/creations/gallery';
import { tellStopped } from '@/data/creations/grants';
import { allInstalled, loadInstalled, resetInstalled } from '@/data/creations/installed';
import { loadNotes, readNote, wipeNotes, writeNote } from '@/data/creations/notes';
import { refreshOffList, restoreOffList } from '@/data/creations/off-list';
import { onRunning, stopped } from '@/data/creations/running';
import { watchRuns } from '@/data/creations/runs';
import { sweepShelves } from '@/data/creations/shelf';
import { watchThemes } from '@/data/creations/themes';
import { lookForUpdates } from '@/data/creations/updates';
import { watchWork } from '@/data/creations/work';
import { galleryThemes } from '@/data/theme-store';
import { playCreatorGames } from '@/data/web-games/creators';

/**
 * What goes on by itself while the app is open: reading what is installed, the
 * list of what is off, new versions, and stopping what may no longer run.
 */
const DAY_MS = 24 * 3_600_000;
/** Opening the app again a moment later is no reason to ask for new versions again. */
const JUST_NOW_MS = 30 * 60_000;
/** A version for testing ends at an hour of its own, and a list can become old while the app is open. */
const LOOK_EVERY_MS = 10 * 60_000;

const LOOKED = 'looked';

function watchStops(): () => void {
  const were = new Set<string>();
  const look = () => {
    for (const it of allInstalled()) {
      const stop = stopped(it) !== null;
      if (stop && !were.has(it.id)) {
        were.add(it.id);
        tellStopped(it.id);
      } else if (!stop) were.delete(it.id);
    }
  };
  look();
  const off = onRunning(look);
  const timer = setInterval(look, LOOK_EVERY_MS);
  return () => {
    off();
    clearInterval(timer);
  };
}

playCreatorGames();

/** For whoever is signed in. Returns how to stop it. */
export function startCreations(): () => void {
  let on = true;
  const offs: (() => void)[] = [];
  const refresh = (since: number) => {
    void refreshOffList();
    const last = readNote(LOOKED);
    if (typeof last === 'number' && last <= Date.now() && Date.now() - last < since) return;
    writeNote(LOOKED, Date.now());
    void lookForUpdates();
  };
  void (async () => {
    await loadNotes();
    forgetAge();
    forgetDevMode();
    await Promise.all([loadInstalled(), restoreOffList()]);
    if (!on) return;
    offs.push(watchStops(), watchThemes(), watchWork(), watchRuns());
    const used = new Map<string, string[]>();
    const use = (id: string, hash: string) => used.set(id, [...(used.get(id) ?? []), hash]);
    for (const it of allInstalled()) [it.hash, ...(it.next ? [it.next.hash] : [])].forEach((hash) => use(it.id, hash));
    // A theme draws its pictures from here, and stays on the phone when its owner signs out.
    for (const { id, gallery } of galleryThemes()) if (gallery) use(id, gallery.hash);
    sweepShelves(used);
    refresh(JUST_NOW_MS);
    const timer = setInterval(() => refresh(DAY_MS), LOOK_EVERY_MS);
    const front = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh(DAY_MS);
    });
    offs.push(() => clearInterval(timer), () => front.remove());
  })();
  return () => {
    on = false;
    offs.forEach((off) => off());
  };
}

/** Sign-out: nothing of this account stays on the phone. */
export async function resetCreations(): Promise<void> {
  resetQuestions();
  resetGallery();
  for (const it of allInstalled()) if (it.kind !== 'theme') tellStopped(it.id);
  resetInstalled();
  sweepShelves(new Map(galleryThemes().map(({ id, gallery }) => [id, gallery ? [gallery.hash] : []])));
  await wipeNotes();
  forgetAge();
  forgetDevMode();
}
