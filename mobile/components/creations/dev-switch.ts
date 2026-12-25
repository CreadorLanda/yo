import { allInstalled } from '@/data/creations/installed';
import { turnDevMode } from '@/data/creations/dev-mode';
import { appAlert } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/**
 * Turns developer mode on, once the person has read what it lets in, or off.
 * Somebody who wants to do harm would ask for exactly this, so it says that
 * too. Answers whether it ended up as was asked.
 */
export function askDevMode(on: boolean): Promise<boolean> {
  if (!on) {
    const tests = allInstalled().filter((it) => it.channel !== 'public').length;
    turnDevMode(false);
    if (tests) showToast(t('developer.off_said'), 'info', 4200);
    return Promise.resolve(true);
  }
  return new Promise((answer) => {
    appAlert(t('developer.on_title'), t('developer.on_body'), [
      { text: t('common.cancel'), style: 'cancel', onPress: () => answer(false) },
      {
        text: t('developer.on_yes'),
        onPress: () => {
          turnDevMode(true);
          answer(true);
        },
      },
    ]);
  });
}
