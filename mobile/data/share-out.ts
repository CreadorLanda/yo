import * as Crypto from 'expo-crypto';

import { createShare, type ShareKind } from '@/data/api/integrations';
import { ApiError } from '@/data/api/client';
import { uploadMedia } from '@/data/api/media';
import { shareReason } from '@/data/also-to';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/** What goes to other apps besides ours, once it is published here. */
export type ShareOut = {
  apps: string[];
  /** A story's words, drawing and stickers, as a see-through picture. */
  overlayUri?: string;
};

/** What fits under a post there. */
const CAPTION_MAX = 2200;

const NAMES: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook' };
const nameOf = (app: string) => NAMES[app] ?? app;

/**
 * Hand it over. The server does the rest by itself, and says in the activity
 * how it went. What was published here stays published, whatever happens there.
 */
export async function shareOut(
  { apps, overlayUri }: ShareOut,
  what: { kind: ShareKind; caption?: string; mediaIds: string[] },
): Promise<void> {
  if (apps.length === 0) return;
  const names = apps.map(nameOf).join(t('connections.names_and'));
  try {
    const overlay = overlayUri ? await uploadMedia({ uri: overlayUri, name: 'words.png', mimeType: 'image/png' }) : undefined;
    const req = { id: Crypto.randomUUID(), apps, kind: what.kind, caption: what.caption && [...what.caption].slice(0, CAPTION_MAX).join(''), media_ids: what.mediaIds, overlay_id: overlay?.id };
    // The id makes a second try safe: what was already taken is not taken twice.
    const { shares } = await createShare(req).catch((e: unknown) => {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) throw e;
      return createShare(req);
    });
    const failed = shares.filter((s) => s.status === 'failed');
    if (failed.length > 0) {
      showToast(
        failed.map((s) => `${nameOf(s.app)}: ${t(`connections.reason_${shareReason(s.reason)}`)}`).join('\n'),
        'error',
        5200,
      );
    } else {
      showToast(t('connections.share_going', { names }), 'success', 2600);
    }
  } catch {
    showToast(t('connections.share_failed', { names }), 'error', 4200);
  }
}
