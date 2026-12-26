import { useEffect } from 'react';

import { getBaseUrl } from '@/data/api/client';
import { getCreation } from '@/data/api/creations';
import { useDevMode } from '@/data/creations/dev-mode';
import { installed, useInstalled } from '@/data/creations/installed';
import { readManifest } from '@/data/creations/manifest';
import { readCreation } from '@/data/creations/model';
import { sealFiles } from '@/data/creations/seal';
import { endTools, putTools } from '@/data/creations/tools';

/**
 * The tools of whoever makes games, over a version under test too: it is where friends
 * are at the table, since what is still on a computer opens on one phone alone. Only
 * where the mode for programmers is on, and nothing of it goes to a computer.
 */
export function useTestTools(id: string | null): void {
  const { mode } = useDevMode();
  const it = useInstalled(id ?? '');
  const build = mode && it?.channel === 'beta' && !it.over ? it.build : null;
  useEffect(() => {
    if (!id || !build) return;
    const session = `beta ${build}`;
    let here = true;
    void getCreation(id, build).then(
      (raw) => {
        const creation = readCreation(raw, getBaseUrl());
        const now = installed(id);
        const manifest = now && readManifest(now.manifest, { id, kind: now.kind, release: now.release, files: sealFiles(now.sealed), permissions: now.permissions, network: now.network });
        if (here && creation && manifest && now.build === build) putTools(session, { turn: 1, kind: now.kind, it: now, manifest }, creation, [], { tells: false });
      },
      // Without them the game opens all the same.
      () => {},
    );
    return () => {
      here = false;
      endTools(session);
    };
  }, [id, build]);
}
