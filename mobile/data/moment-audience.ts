import type { MomentVisibility } from '@/data/api/stories';
import type { StoryVisibility } from '@/data/mock';

/**
 * Who sees a story kept on the profile, inside who sees the story. The server
 * never shows a moment to anyone the story leaves out (momentAudience in the
 * stories module), so the app must not offer to: "Everyone" exists only on a
 * public story, and a story for a few people is kept for the same people.
 */
export type MomentAudience = 'public' | 'contacts' | 'same' | 'private';

/** The choices a story leaves, widest first. */
export function momentAudiences(story: StoryVisibility): MomentAudience[] {
  if (story === 'public') return ['public', 'contacts', 'private'];
  return story === 'contacts' ? ['contacts', 'private'] : ['same', 'private'];
}

/** Who really sees it, for a moment asked for as `moment` on this story. */
export function momentReach(story: StoryVisibility, moment: MomentVisibility): MomentAudience {
  if (moment === 'private') return 'private';
  if (story === 'public') return moment;
  return story === 'contacts' ? 'contacts' : 'same';
}

/** What the server is asked for. "The same people" is a moment that narrows nothing. */
export function momentRequest(reach: MomentAudience): MomentVisibility {
  return reach === 'same' ? 'public' : reach;
}
