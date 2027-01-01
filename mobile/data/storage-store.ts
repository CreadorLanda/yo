import { appAlert, type DialogButton } from '@/data/dialog-store';
import { listMediaRefs } from '@/data/db/messages';
import { cachedMediaFiles, formatBytes, removeCachedMedia } from '@/data/media-cache';
import { storageByChat, type Usage } from '@/data/storage-usage';
import { t } from '@/i18n';

export async function measureStorage() {
  // Without the database (as on the web) no file is known to be any chat's.
  const refs = await listMediaRefs().catch(() => []);
  return storageByChat(cachedMediaFiles(), refs, Date.now());
}

/** Say what would be lost, and delete what the person chooses. */
export function askToClearChat(name: string, usage: Usage, done: () => void): void {
  const clear = (ids: string[]) => () => {
    removeCachedMedia(ids);
    done();
  };
  const older = usage.bytes - usage.recentBytes;
  const lines = [t('storage.messages_stay')];
  if (usage.recentBytes > 0) lines.push(t('storage.recent', { size: formatBytes(usage.recentBytes) }));
  if (older > 0) lines.push(t('storage.older', { size: formatBytes(older) }));
  const buttons: DialogButton[] = [{ text: t('common.cancel'), style: 'cancel' }];
  if (usage.recentBytes > 0 && older > 0) {
    buttons.push({ text: t('storage.clear_recent', { size: formatBytes(usage.recentBytes) }), onPress: clear(usage.recentIds) });
  }
  buttons.push({ text: t('storage.clear_all', { size: formatBytes(usage.bytes) }), style: 'destructive', onPress: clear(usage.ids) });
  appAlert(name, lines.join('\n\n'), buttons);
}
