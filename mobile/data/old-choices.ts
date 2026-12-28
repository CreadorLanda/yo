import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';

import { me } from './api/users';
import { apiLoadOnboardingChoices, apiSaveOnboardingChoices, getNotifPrefs, patchNotifPrefs } from './api/notifications';
import { getCurrentUser } from './auth-store';
import { appAlert } from './dialog-store';
import { choicesDue, type OldChoice } from './old-choices-due';
import { registerPushWithServer } from './push';
import { t } from '@/i18n';

/**
 * The last step of the sign-up used to come with its two switches off, and
 * whoever just went on had neither messages announced nor an account that others
 * find (#813). Nobody can tell them from those who wanted it so. They are asked,
 * once, and nothing changes unless they say yes.
 */
const keyOf = (userId: string) => `zwo.old_choices.v1.${userId}`;
let looked: string | null = null;

/** Nothing to ask: the choices of this account were made on the new screen. */
export async function choicesWereMade(): Promise<void> {
  const id = getCurrentUser()?.id;
  if (id) await SecureStore.setItemAsync(keyOf(id), 'asked').catch(() => {});
}

/** Asks what there is to ask. True when a question is on the screen. */
export async function askOldChoices(still: () => boolean): Promise<boolean> {
  const id = getCurrentUser()?.id;
  if (!id || looked === id) return false;
  let due: OldChoice[];
  try {
    if (await SecureStore.getItemAsync(keyOf(id))) return false;
    const [prefs, shown, user, phone] = await Promise.all([getNotifPrefs(), apiLoadOnboardingChoices(), me(), Notifications.getPermissionsAsync().catch(() => null)]);
    due = choicesDue({ prefs, contactsVisible: shown.contacts_visible, isPublic: user.username_public, phoneAllows: phone?.status === 'granted' });
  } catch {
    return false;
  }
  if (!still() || getCurrentUser()?.id !== id) return false;
  looked = id;
  await choicesWereMade();
  for (const what of due) {
    appAlert(t(`old_choices.${what}_title`), t(`old_choices.${what}_body`), [
      { text: t('old_choices.no'), style: 'cancel' },
      { text: t(`old_choices.${what}_yes`), onPress: () => void turnOn(what) },
    ]);
  }
  return due.length > 0;
}

async function turnOn(what: OldChoice): Promise<void> {
  try {
    if (what === 'found') await apiSaveOnboardingChoices({ contacts_visible: true });
    else {
      await patchNotifPrefs({ messages: true, groups: true, stories: true });
      void registerPushWithServer().catch(() => {});
    }
  } catch {
    appAlert(t('settings.privacy_failed_title'), t('old_choices.failed'));
  }
}
