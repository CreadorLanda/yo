import type { GameId, PlayRanked, RankScope } from '@/data/api/play';

/**
 * Where someone stands in a game, and the card of it that goes on a story.
 *
 * The card holds what was true when it was shared: a place in a ranking moves,
 * and a story about being first should not say second an hour later.
 */

/** What the card says large: the place, the points, or the wins in a row. */
export const RANK_LOOKS = ['place', 'points', 'streak'] as const;
export type RankLook = (typeof RANK_LOOKS)[number];

export type RankShare = {
  /** As it came: a newer app may share a game this one does not know. */
  game: string;
  look: RankLook;
  scope: RankScope;
  place: number;
  points: number;
  played: number;
  won: number;
  streak: number;
};

/** How many ready-made lines there are for each look: `play.rank_say_place_1`… */
export const RANK_LINES = 3;

/** The levels, from the points each starts at. */
const LEVELS = [
  { from: 1300, key: 'legend' },
  { from: 1150, key: 'master' },
  { from: 1050, key: 'ace' },
  { from: 950, key: 'player' },
  { from: 0, key: 'rookie' },
] as const;

/** The i18n key of the level some points are. */
export const levelKey = (points: number) =>
  `play.level_${(LEVELS.find((l) => points >= l.from) ?? LEVELS[LEVELS.length - 1]).key}`;

/** What there is to show off. First of one is not a place, and one win is not a run. */
export function looksFor(me: Pick<PlayRanked, 'streak'>, total: number): RankLook[] {
  return RANK_LOOKS.filter((l) => (l === 'place' ? total > 1 : l === 'streak' ? me.streak > 1 : true));
}

export const shareOf = (game: GameId, scope: RankScope, look: RankLook, me: PlayRanked): RankShare => ({
  game, look, scope, place: me.place, points: me.points, played: me.played, won: me.won, streak: me.streak,
});

/** What the story editor opens with: the card, and what else it could say large. */
export type RankDraft = { rank: RankShare; looks: RankLook[] };

/** The card as a route parameter, and back. Null for anything else. */
export const rankParam = ({ rank, looks }: RankDraft) => JSON.stringify({ ...rank, looks });

export function readRankParam(raw: string | undefined): RankDraft | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Record<string, unknown> | null;
    const rank = v && typeof v === 'object' ? readRank(v) : null;
    if (!v || !rank) return null;
    const given = Array.isArray(v.looks) ? v.looks : [];
    return { rank, looks: RANK_LOOKS.filter((l) => l === rank.look || given.includes(l)) };
  } catch {
    return null;
  }
}

/** The look after this one, round and round. */
export const nextLook = ({ rank, looks }: RankDraft): RankLook => looks[(looks.indexOf(rank.look) + 1) % looks.length] ?? rank.look;

const count = (v: unknown, most = 1_000_000) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(most, Math.max(0, Math.round(v))) : 0;

/** A card as it came in a story, or null when it is not one. */
export function readRank(v: Record<string, unknown>): RankShare | null {
  const look = RANK_LOOKS.find((l) => l === v.look);
  if (typeof v.game !== 'string' || !v.game || !look) return null;
  return {
    game: v.game,
    look,
    scope: v.scope === 'everyone' ? 'everyone' : 'friends',
    place: Math.max(1, count(v.place)),
    points: count(v.points),
    played: count(v.played),
    won: count(v.won),
    streak: count(v.streak),
  };
}
