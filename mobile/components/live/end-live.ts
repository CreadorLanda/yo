import { closeLive, patchLive, type ActiveLive } from '@/data/active-live';
import { endLive, liveStats } from '@/data/api/lives';
import { appAlert } from '@/data/dialog-store';
import { refreshRunningLives } from '@/data/live-store';
import { t } from '@/i18n';

let ending = false;

/**
 * Ask a host whether to end their live, and end it. The live screen and the small
 * window share it.
 *
 * It closes only once the server confirms: a request that failed would otherwise
 * drop the host out of a broadcast that is still on air. `after` runs with the
 * numbers in place, for the small window to open the screen that shows them.
 */
export function endLiveAsking(live: ActiveLive, after?: () => void): void {
  const liveId = live.grant?.live.id;
  if (!liveId) return;
  appAlert(t('live.end_title'), t('live.end_body'), [
    { text: t('common.cancel'), style: 'cancel' },
    {
      text: t('live.end_confirm'),
      style: 'destructive',
      onPress: async () => {
        if (ending) return;
        ending = true;
        try {
          await endLive(liveId);
          await refreshRunningLives();
        } catch {
          appAlert(t('live.end_title'), t('live.end_failed'));
          return;
        } finally {
          ending = false;
        }
        const stats = await liveStats(liveId).catch(() => null);
        if (!stats) {
          closeLive();
          return;
        }
        patchLive(live.key, { stats });
        after?.();
      },
    },
  ]);
}
