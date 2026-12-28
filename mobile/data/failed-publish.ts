import { appAlert } from '@/data/dialog-store';
import { t } from '@/i18n';

/** One that did not get there stays until somebody says what is to be done with it, also after the app was closed. */
export function askAboutFailed({ retry, discard }: { retry: () => void; discard: () => void }): void {
  appAlert(t('posts.failed_title'), t('posts.failed_body'), [
    { text: t('posts.retry_upload'), onPress: retry },
    { text: t('posts.discard_failed'), style: 'destructive', onPress: discard },
    { text: t('common.cancel'), style: 'cancel' },
  ]);
}
