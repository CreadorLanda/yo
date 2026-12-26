/**
 * Publishing at Instagram and Facebook what is published here (#337): where it
 * can go, what starts chosen, and why something cannot go. Pure, for tests.
 */
import type { ShareKind, ToolkitDTO } from '@/data/api/integrations';

/** What is being published, as far as the other apps care. */
export type ShareFacts = { kind: ShareKind; photos: number; videos: number; caption?: string };

export type ShareApp = { slug: string; name: string; account: string; auto: Record<ShareSource, boolean> };

/** Each has a switch of its own for going out by itself. */
export type ShareSource = 'stories' | 'posts' | 'channels';

/** The social apps this can go to: connected, with a page where one is needed. */
export function shareApps(apps: ToolkitDTO[] | null): ShareApp[] {
  return (apps ?? []).flatMap((a) =>
    a.connection?.status === 'active' && a.social?.can_share && !a.social.needs_page
      ? [{
          slug: a.slug,
          name: a.name,
          account: a.social.page?.name ?? a.connection.account,
          auto: { stories: a.social.auto_stories, posts: a.social.auto_posts, channels: a.social.auto_channels },
        }]
      : [],
  );
}

/** A social app that could be connected, when none is yet. */
export function socialToConnect(apps: ToolkitDTO[] | null): boolean {
  const social = (apps ?? []).filter((a) => a.group === 'social');
  return social.some((a) => a.available) && !social.some((a) => a.connection);
}

export const REASONS = [
  'video_story', 'needs_photo', 'mixed', 'long_video', 'needs_page', 'refused', 'format', 'gone', 'expired', 'unknown', 'disconnected',
] as const;
export type ShareReason = (typeof REASONS)[number];

/** A reason this version has words for. */
export const shareReason = (reason: string | undefined): ShareReason => REASONS.find((r) => r === reason) ?? 'refused';

/** Why it cannot go there, before anyone asks. The server has the last word. */
export function cannotShare(app: string, f: ShareFacts): ShareReason | null {
  const facebook = app === 'facebook';
  if (f.kind === 'story') return facebook && f.videos > 0 ? 'video_story' : null;
  if (f.photos + f.videos === 0) return facebook && f.caption !== undefined ? null : 'needs_photo';
  return facebook && f.videos > 0 && f.photos + f.videos > 1 ? 'mixed' : null;
}

/**
 * Where it goes: what the person tapped, or else what goes by itself. Nothing
 * does when it is for a few people here: over there anyone would see it.
 */
export function chosenApps(
  apps: ShareApp[],
  source: ShareSource,
  facts: ShareFacts,
  tapped: Readonly<Record<string, boolean>>,
  forFew: boolean,
): string[] {
  return apps.filter((a) => !cannotShare(a.slug, facts) && (tapped[a.slug] ?? (a.auto[source] && !forFew))).map((a) => a.slug);
}
