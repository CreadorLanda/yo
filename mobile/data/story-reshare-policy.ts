import type { Story } from '@/data/mock';

/**
 * The pure side of resharing a mention (#655): what to fetch, where to go,
 * and how to say where the story names you. Kept apart from the store so the
 * tests need no device modules.
 */

/** Media id out of an /api/media/<uuid>/file URL, as media-cache reads it. */
function mediaId(url: string): string | null {
  return url.match(/media\/([0-9a-f-]{36})\/file/i)?.[1] ?? null;
}

/** The media id to fetch for a reshare, or null when the story has none to give. */
export function reshareMediaId(story: Pick<Story, 'kind' | 'coverUri' | 'canReshare'>): string | null {
  if (!story.canReshare || (story.kind !== 'image' && story.kind !== 'video')) return null;
  return story.coverUri ? mediaId(story.coverUri) : null;
}

/** The camera route that opens the editor on a reshare of story, with its file at localUri. */
export function reshareRoute(
  story: Pick<Story, 'id' | 'kind' | 'caption' | 'user' | 'username'>,
  localUri: string,
): string {
  const params = new URLSearchParams();
  params.set('forwardMedia', localUri);
  params.set('forwardKind', story.kind === 'video' ? 'video' : 'image');
  if (story.caption.trim()) params.set('forwardText', story.caption.trim());
  params.set('reshareId', story.id);
  params.set('reshareName', story.user || story.username.replace(/^@/, ''));
  return `/camera?${params.toString()}`;
}

/** "Mencionado/a em…" sheet key for where the story names you. */
export function mentionWhereKey(kind: Story['mentionKind']): string {
  switch (kind) {
    case 'sticker':
      return 'stories.mention_where_sticker';
    case 'comment':
      return 'stories.mention_where_comment';
    default:
      return 'stories.mention_where_caption';
  }
}
