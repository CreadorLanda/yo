import { useEffect, useRef } from 'react';

import type { Trouble } from '@/components/web-games/use-game-line';
import { tellErrors } from '@/data/api/creations';
import { useInstalled } from '@/data/creations/installed';
import { begun, heard, type Run } from '@/data/creations/run-report';
import { beginRun, type Watched } from '@/data/creations/runs';
import { hearProbe, tellPainted, useOpenTools } from '@/data/creations/tools';
import { phoneParts } from '@/data/this-phone';
import type { Probe } from '@/data/web-games/probe';
import { useStableCallback } from '@/hooks/use-stable-callback';

/** For whoever made it, whatever language the phone is in. */
const WORDS: Record<Trouble, string> = {
  away: 'Its page could not be fetched.',
  late: 'It drew nothing in the time the app waits for.',
  stuck: 'It stopped answering while it was open.',
  gone: 'The phone closed its page. It may have used too much memory.',
};

/**
 * What is heard of a creator's game while it is open, and whom it is for. Of a
 * version under test, its creator, who was allowed to know. Of one from their
 * own computer, their tools. Of one from the gallery, nobody: what broke is
 * kept here until the page closes, and goes only if the person says so.
 */
export function useWatchedGame(id: string | null) {
  const it = useInstalled(id ?? '');
  const channel = it?.channel;
  const build = it?.build;
  const fresh = useOpenTools()?.fresh;
  const watched = useRef<Watched | null>(null);
  const broke = useRef<Run | null>(null);
  useEffect(() => {
    if (!id || !build) return;
    broke.current = begun(build, Date.now());
    watched.current = beginRun(id);
    return () => {
      watched.current?.end();
      watched.current = null;
    };
  }, [id, build]);

  const onProbe = useStableCallback((m: Probe) => {
    if (!id) return;
    hearProbe(id, m);
    watched.current?.hear(m);
    if (broke.current && m.type === 'log') broke.current = heard(broke.current, m);
  });
  const onTrouble = useStableCallback((trouble: Trouble) => {
    // A phone with no network says nothing of the game.
    if (trouble !== 'away') onProbe({ type: 'log', level: 'error', text: WORDS[trouble] });
  });
  const onPainted = useStableCallback((ms: number) => {
    if (id) tellPainted(id, ms);
  });
  const onTell = useStableCallback(async () => {
    const run = broke.current;
    if (!id || !run?.errors.length) return false;
    try {
      await tellErrors(id, { build: run.build, device: phoneParts(), errors: run.errors });
      return true;
    } catch {
      return false;
    }
  });
  if (!id || !it) return {};
  return {
    onProbe,
    onTrouble,
    ...(it.over ? { fresh, onPainted } : {}),
    ...(channel === 'dev' ? { mark: 'work' as const } : channel === 'beta' ? { mark: 'test' as const } : { onTell }),
  };
}
