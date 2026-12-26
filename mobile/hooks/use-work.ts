import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError, getBaseUrl } from '@/data/api/client';
import { getSession } from '@/data/api/creators';
import type { Cannot } from '@/data/creations/install';
import { isRaw } from '@/data/creations/model';
import { endTools, hearProbe, putTools } from '@/data/creations/tools';
import { closeWork, openWork, readWork, type OpenWork, type Work } from '@/data/creations/work';
import { keepRealtime } from '@/data/realtime-socket';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { t } from '@/i18n';

/**
 * `waiting`: the computer sent nothing yet. `missing`: it was closed, or it is
 * the session of somebody else. `away`: nobody answered, and nothing is open.
 */
export type WorkState = {
  state: 'loading' | 'waiting' | 'open' | 'missing' | 'away';
  work: Work | null;
  open: OpenWork | null;
  /** Why the last save does not open. What was open before it goes on. */
  wrong: { why: Cannot; reason?: string } | null;
};

const EMPTY: WorkState = { state: 'loading', work: null, open: null, wrong: null };

/** What is on the computer now, kept up at each save for as long as the page is open. */
export function useWork(session: string): WorkState & { again: () => void } {
  const [now, setNow] = useState<WorkState>(EMPTY);
  const here = useRef(true);
  const going = useRef<{ busy: boolean; more: boolean }>({ busy: false, more: false });
  const opened = useRef<string | null>(null);

  const look = useStableCallback(async () => {
    // Saved again while the last one was on its way: once more after it, however many times it was.
    if (going.current.busy) {
      going.current.more = true;
      return;
    }
    going.current = { busy: true, more: false };
    try {
      const work = readWork(await getSession(session), getBaseUrl());
      if (!here.current) return;
      if (!work) setNow((was) => ({ ...was, state: 'missing' }));
      else if (!work.turn) setNow({ state: 'waiting', work, open: null, wrong: null });
      else if (work.turn !== now.open?.turn || now.wrong) {
        const r = await openWork(work);
        if (!here.current) {
          if (r.ok) closeWork(r.open.it.id);
          return;
        }
        if (r.ok) {
          opened.current = r.open.it.id;
          putTools(session, r.open, work.creation!, work.findings);
        }
        if (!r.ok && opened.current) hearProbe(opened.current, { type: 'log', level: 'error', text: t('developer.work_wrong_line', { why: t(`creations.cannot_${r.why}`, { name: work.name }) }) });
        setNow((was) => (r.ok ? { state: 'open', work, open: r.open, wrong: null } : { state: 'open', work, open: was.open, wrong: { why: r.why, reason: r.reason } }));
      } else setNow((was) => ({ ...was, state: 'open', work }));
    } catch (e) {
      if (!here.current) return;
      const gone = e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429;
      setNow((was) => (gone ? { ...was, state: 'missing' } : was.open ? was : { ...was, state: 'away' }));
    } finally {
      const { more } = going.current;
      going.current = { busy: false, more: false };
      if (more && here.current) void look();
    }
  });

  /** Nothing of it stays: not the tools, nor what it lay over what is installed. */
  const leave = useStableCallback(() => {
    endTools(session);
    if (opened.current) closeWork(opened.current);
    opened.current = null;
  });

  useEffect(() => {
    here.current = true;
    void look();
    const off = keepRealtime(
      ({ type, payload }) => {
        if (type !== 'creators.dev' || !isRaw(payload) || payload.session !== session) return;
        if (payload.closed === true) {
          setNow((was) => ({ ...was, state: 'missing', open: null }));
          leave();
        } else void look();
      },
      () => void look(),
    );
    return () => {
      here.current = false;
      off();
      leave();
    };
  }, [session, look, leave]);

  const again = useCallback(() => {
    setNow((was) => (was.open ? was : { ...was, state: 'loading' }));
    void look();
  }, [look]);
  return { ...now, again };
}
