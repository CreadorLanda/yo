import { useState } from 'react';

import type { FrenchCard, PlayMove, PlayPerson } from '@/data/api/play';
import { firstName } from '@/data/play-model';
import { whoIs } from '@/data/play-people';
import { t } from '@/i18n';

/** What every table has in common, whatever is played on it: names, and one move at a time. */

/** Who is who. Whoever leaves keeps their place at the table until the end. */
export function namesAt(people: readonly PlayPerson[]) {
  const personOf = (id: string): PlayPerson => whoIs(id, people);
  return { personOf, nameOf: (id?: string) => (id ? firstName(personOf(id)) || t('play.someone') : '') };
}

/** One move for each turn: what was sent, until the table answers or moves on. */
export function useOneMove(ply: number, onMove: (move: PlayMove) => Promise<boolean>) {
  const [asked, setAsked] = useState<{ ply: number; card?: FrenchCard } | null>(null);
  // Forgotten once the turn is over: the next game counts its turns from the start again.
  if (asked && asked.ply !== ply) setAsked(null);
  const send = async (move: PlayMove, card?: FrenchCard) => {
    setAsked({ ply, card });
    if (!(await onMove({ ...move, ply }))) setAsked(null);
  };
  return { waiting: asked?.ply === ply ? asked : null, send };
}
