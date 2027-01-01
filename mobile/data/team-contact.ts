import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';

import { appAlert } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/** The public contact the Privacy Policy gives. Change both together. */
export const TEAM_EMAIL = 'creadorlanda@gmail.com';

/**
 * Write to the team by e-mail. It needs no session, so it also serves whoever
 * cannot sign in. A phone with no mail app is shown the address to copy.
 */
export async function contactTeam(): Promise<void> {
  try {
    await Linking.openURL(`mailto:${TEAM_EMAIL}?subject=${encodeURIComponent(t('team_contact.subject'))}`);
  } catch {
    appAlert(t('settings.help_contact'), t('team_contact.no_mail_app', { email: TEAM_EMAIL }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('team_contact.copy'),
        onPress: () => {
          void Clipboard.setStringAsync(TEAM_EMAIL).then(() => showToast(t('team_contact.copied')));
        },
      },
    ]);
  }
}
