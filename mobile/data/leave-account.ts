import { deleteMe } from './api/users';
import { clearSession } from './auth-store';
import { appAlert } from './dialog-store';
import { importsAtRisk } from './imports-store';
import { leaveToOnboarding } from './navigation';
import { resetAllStores } from './reset';
import { t } from '@/i18n';

/** The two ways out of an account, asked for in Settings and by the terms. */

/**
 * Everything this account left on the phone, then its session, then the way out.
 *
 * Every in-memory store, the encrypted database and the media cache: each one
 * outlives the account that filled it, so the next person to sign in inherits
 * the last one's data (see data/reset). Before `clearSession`, not alongside
 * it: the first step unregisters this device for push, and that call needs the
 * token the session is about to erase. `resetAllStores` never rejects and each
 * step is bounded. The screen changes only after the teardown, so a new session
 * cannot race a pending reset of this account's stores.
 */
async function leave(): Promise<void> {
  await resetAllStores();
  await clearSession();
  leaveToOnboarding();
}

export async function askToSignOut(): Promise<void> {
  // What was imported (#771) leaves this phone too: say so when it could not come back.
  const lost = await importsAtRisk();
  appAlert(t('settings.logout_title'), [t('settings.logout_body'), lost && t(`wa_import.logout_${lost}`)].filter(Boolean).join('\n\n'), [
    { text: t('settings.cancel'), style: 'cancel' },
    { text: t('settings.logout_confirm'), style: 'destructive', onPress: () => void leave() },
  ]);
}

/**
 * Deleting the account. Two steps, and the second names what goes.
 *
 * The button used to open a dialog whose destructive option had no
 * handler at all — it looked like a decision and did nothing. Now it is
 * real and irreversible, which is exactly why it asks twice.
 */
export function askToDeleteAccount(): void {
  appAlert(t('settings.delete_confirm_title'), t('settings.delete_confirm_body'), [
    { text: t('settings.cancel'), style: 'cancel' },
    {
      text: t('settings.delete_continue'),
      style: 'destructive',
      onPress: () =>
        appAlert(t('settings.delete_final_title'), t('settings.delete_final_body'), [
          { text: t('settings.cancel'), style: 'cancel' },
          { text: t('settings.delete'), style: 'destructive', onPress: () => void deleteAccount() },
        ]),
    },
  ]);
}

/**
 * Leave only if the account actually went.
 *
 * This navigated in a `.finally`, so a failed delete looked exactly like a
 * successful one: a generic dialog for a moment, then onboarding. And the
 * session was cleared only on success, so the token stayed in the keychain —
 * the next launch restored it and dropped you back into the account you thought
 * you had deleted. The server refused every delete for anyone who had ever sent
 * a message, so that was the normal path, not the edge case.
 */
async function deleteAccount(): Promise<void> {
  try {
    await deleteMe();
  } catch {
    // Stay put. The account is still there, and so is the session that reaches it.
    appAlert(t('settings.delete_failed_title'), t('settings.delete_failed_body'));
    return;
  }
  await leave();
}
