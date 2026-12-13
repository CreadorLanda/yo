import { router } from 'expo-router';

import { startAnonDM } from '@/data/api/anon';
import { ANON_DEFAULT_TTL } from '@/data/anon-model';
import { refreshAnon } from '@/data/anon-store';
import { appAlert } from '@/data/dialog-store';
import { t } from '@/i18n';

/**
 * Start an anonymous conversation with someone, after saying plainly what it
 * is: they see Anónimo (or the name, if chosen), it disappears in 24h, and it
 * is not end-to-end encrypted.
 */
export function confirmAnonDM(userId: string, name: string): void {
  const start = (anonymous: boolean) =>
    void startAnonDM(userId, ANON_DEFAULT_TTL, anonymous)
      .then((c) => {
        void refreshAnon();
        router.push(`/anon/${c.id}`);
      })
      .catch(() => appAlert(t('anon_conv.start_dm'), t('anon_conv.start_dm_failed')));

  appAlert(t('anon_conv.start_dm_title', { name }), t('anon_conv.start_dm_body'), [
    { text: t('anon_conv.start_dm_anon'), onPress: () => start(true) },
    { text: t('anon_conv.start_dm_named'), onPress: () => start(false) },
    { text: t('common.cancel'), style: 'cancel' },
  ]);
}
