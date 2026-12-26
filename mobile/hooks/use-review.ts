import { useCallback, useEffect, useState } from 'react';

import { getBaseUrl } from '@/data/api/client';
import { getForReview, listCreators, listGuests, listQueue, listReports, listTeamNotes } from '@/data/api/staff';
import type { Cannot } from '@/data/creations/install';
import { readCreators, readGuests, readQueue, readReports, readReview, readTeamNotes, type Review } from '@/data/creations/review-model';
import { endTools, putTools } from '@/data/creations/tools';
import { closeWork, openWork, type OpenWork } from '@/data/creations/work';
import { useAsked } from '@/hooks/use-asked';

export const askQueue = async (state: 'review' | 'sample', before?: string) => readQueue(await listQueue(state, before), getBaseUrl());
export const askReports = async (state: 'open' | 'closed', before?: string) => readReports(await listReports(state, before), getBaseUrl());
export const useQueue = (state: 'review' | 'sample') => useAsked(`queue ${state}`, () => askQueue(state));
export const useReports = (state: 'open' | 'closed') => useAsked(`reports ${state}`, () => askReports(state));

export const askCreators = async (q: string, from = 0) => readCreators(await listCreators(q, from), from);
export const useCreators = (q: string) => useAsked(`creators ${q}`, () => askCreators(q));
export const askGuests = async (from = 0) => readGuests(await listGuests(from), from);
export const useGuests = () => useAsked('guests', () => askGuests());
export const askTeamNotes = async (state: 'open' | 'closed', before?: string) => readTeamNotes(await listTeamNotes(state, before), getBaseUrl());
export const useTeamNotes = (state: 'open' | 'closed') => useAsked(`notes ${state}`, () => askTeamNotes(state));

export const useReview = (build: string) =>
  useAsked<Review>(`review ${build}`, async () => {
    const it = readReview(await getForReview(build), getBaseUrl());
    if (!it) throw new Error('unreadable');
    return it;
  });

type Run = { open: OpenWork | null; wrong: { why: Cannot; reason?: string } | null };

/** Opens a version as whoever installs it would have it, over whatever is on this phone, and takes it away with the page. */
export function useReviewRun(review: Review | null): Run & { again: () => void } {
  const [run, setRun] = useState<Run>({ open: null, wrong: null });
  const [attempt, setAttempt] = useState(0);
  const build = review?.version.build;
  useEffect(() => {
    if (!review || !build) return;
    let here = true;
    const session = `review ${build}`;
    let opened: string | null = null;
    void openWork({ creation: review.creation, turn: 1 }, 'beta')
      .then((r) => {
        if (r.ok && !here) closeWork(r.open.it.id);
        if (!here) return;
        if (r.ok) {
          opened = r.open.it.id;
          putTools(session, r.open, review.creation!, review.findings, { tells: false });
        }
        setRun(r.ok ? { open: r.open, wrong: null } : { open: null, wrong: { why: r.why, reason: r.reason } });
      })
      .catch(() => here && setRun({ open: null, wrong: { why: 'away' } }));
    return () => {
      here = false;
      endTools(session);
      if (opened) closeWork(opened);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the same version is opened once, and again when somebody asks for it
  }, [build, attempt]);
  const again = useCallback(() => {
    setRun({ open: null, wrong: null });
    setAttempt((n) => n + 1);
  }, []);
  return { ...run, again };
}
