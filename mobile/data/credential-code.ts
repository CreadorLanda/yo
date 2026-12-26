import { ApiError } from '@/data/api/client';
import { authReauthStart } from '@/data/api/auth';
import { appAlert, appPrompt } from '@/data/dialog-store';
import { t } from '@/i18n';

/** What went wrong while changing the email or the number, said to the person. */
export function credentialError(err: unknown): void {
  const code = err instanceof ApiError ? err.code : '';
  const body =
    code === 'credential_unavailable'
      ? t('settings.credential_conflict')
      : code === 'reauthentication_required'
        ? t('settings.reauth_failed')
        : code === 'verification_delivery_unavailable'
          ? t('settings.delivery_unavailable')
          : t('settings.credential_failed_body');
  appAlert(t('settings.credential_failed_title'), body);
}

/** Asks for the six digits that were sent, and stays open until they are right. */
export function askCode(title: string, message: string, onCode: (code: string) => Promise<void>): void {
  appPrompt(title, {
    message,
    placeholder: t('settings.credential_code_placeholder'),
    secure: true,
    keyboard: 'number-pad',
    cancelLabel: t('common.cancel'),
    submitLabel: t('common.confirm'),
    onSubmit: async (value) => {
      const code = value.trim();
      if (!/^\d{6}$/.test(code)) return false;
      try {
        await onCode(code);
        return true;
      } catch (err) {
        credentialError(err);
        return false;
      }
    },
  });
}

/** Proves it is them, with a code sent to the number they have now, before a change. */
export async function reauthenticate(phone: string, onCode: (code: string) => Promise<void>): Promise<void> {
  if (!phone) {
    appAlert(t('settings.credential_failed_title'), t('settings.phone_unavailable'));
    return;
  }
  try {
    const res = await authReauthStart(phone);
    if (res.dev_code) await onCode(res.dev_code);
    else askCode(t('settings.reauth_code_title'), t('settings.reauth_code_hint'), onCode);
  } catch (err) {
    credentialError(err);
  }
}
