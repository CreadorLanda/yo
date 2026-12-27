import type { Story } from '@/data/mock';

type Told = Pick<Story, 'id' | 'authorId' | 'user' | 'isViewed'>;

/** The stories of one person that come one after the other: one face of the cube. */
export type StoryRun = { key: string; first: number; last: number };

/** `alone` gives each story a face of its own, for the moments of one person. */
export function runsOf(stories: readonly Told[], alone = false): StoryRun[] {
  const runs: StoryRun[] = [];
  const times = new Map<string, number>();
  let who: string | null = null;
  stories.forEach((story, i) => {
    const author = alone ? story.id : (story.authorId ?? story.user);
    if (author === who) {
      runs[runs.length - 1].last = i;
      return;
    }
    who = author;
    const nth = times.get(author) ?? 0;
    times.set(author, nth + 1);
    runs.push({ key: nth ? `${author}#${nth}` : author, first: i, last: i });
  });
  return runs;
}

/** Which story to show on turning to a run: where it was left, else the first not seen. */
export function landing(stories: readonly Told[], run: StoryRun, left: Record<string, string>): string {
  const own = stories.slice(run.first, run.last + 1);
  const was = own.find((s) => s.id === left[run.key]);
  return (was ?? own.find((s) => !s.isViewed) ?? own[0]).id;
}

/**
 * The place of every run on the cube, counted from the one on screen: the list
 * can grow or shrink before it without anything on the glass moving. Null when
 * that one is no longer in the list.
 */
export function placesFor(runs: readonly { key: string }[], at: { key: string; place: number }): number[] | null {
  const here = runs.findIndex((r) => r.key === at.key);
  return here < 0 ? null : runs.map((_, i) => at.place + i - here);
}

type Shown = Pick<Story, 'createdAt' | 'isViewed'>;
export type StoryItem<S, P> = { story: S } | { post: P };

/**
 * The page of the stories: what was not seen, with the posts that are still
 * among them, the last one first, and then the stories that were seen.
 */
export function onThePage<S extends Shown, P extends { createdAt: string }>(stories: readonly S[], posts: readonly P[]): StoryItem<S, P>[] {
  const at = (when?: string) => Date.parse(when ?? '') || 0;
  const fresh: { at: number; item: StoryItem<S, P> }[] = [
    ...stories.filter((s) => !s.isViewed).map((story) => ({ at: at(story.createdAt), item: { story } })),
    ...posts.map((post) => ({ at: at(post.createdAt), item: { post } })),
  ];
  // With no post among them they stay in the order that they came in.
  if (posts.length) fresh.sort((a, b) => b.at - a.at);
  return [...fresh.map((f) => f.item), ...stories.filter((s) => s.isViewed).map((story) => ({ story }))];
}

/** One person of the row of faces: the story to open, the first that was not seen, and whether all were. */
export type StoryTeller<S> = { key: string; next: S; seen: boolean };

/** One face for each person, those with something new first, each in the order that their first story came. */
export function byAuthor<S extends Told>(stories: readonly S[]): StoryTeller<S>[] {
  const all = new Map<string, StoryTeller<S>>();
  for (const s of stories) {
    const key = s.authorId ?? s.user;
    const had = all.get(key);
    if (!had) all.set(key, { key, next: s, seen: !!s.isViewed });
    else if (had.seen && !s.isViewed) all.set(key, { key, next: s, seen: false });
  }
  const list = [...all.values()];
  return [...list.filter((p) => !p.seen), ...list.filter((p) => p.seen)];
}

/** Two in a row. When one is over, the first has a whole row, so that no row ends in a hole. */
export function inRows<S>(stories: readonly S[]): S[][] {
  const rows: S[][] = [];
  let i = 0;
  if (stories.length % 2) rows.push([stories[i++]]);
  for (; i < stories.length; i += 2) rows.push([stories[i], stories[i + 1]]);
  return rows;
}
