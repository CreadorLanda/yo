import { appAlert } from '@/data/dialog-store';
import { setGifConsent } from '@/data/gif/consent';
import { t } from '@/i18n';

/** Asks whether the app may go to the provider: for one GIF, and from then on for all. */
export function askForGifs(): void {
  appAlert(t('gifs.ask_title'), t('gifs.ask_body'), [
    { text: t('gifs.not_now'), style: 'cancel' },
    { text: t('gifs.allow'), onPress: () => void setGifConsent(true) },
  ]);
}
