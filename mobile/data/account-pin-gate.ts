import { ApiError } from '@/data/api/client';
import { appAlert, appPrompt } from '@/data/dialog-store';
import { canSubmitPin } from '@/data/pin-pad-policy';
import { t } from '@/i18n';

const codeOf = (err: unknown): string => (err instanceof ApiError ? err.code : '');

function whyNot(err: unknown): string {
  const code = codeOf(err);
  if (code === 'invalid_pin') return t('account_pin.login_wrong');
  if (code === 'pin_locked' || code === 'rate_limited') return t('auth.phone.rate_limited');
  return t('account_pin.login_failed');
}

/**
 * Something the server does only with the account PIN, when the account has
 * one. Tried without it first: the server says when it is needed, and an
 * empty PIN is not counted as a wrong one. Null when the person gave up.
 */
export async function withAccountPin<T>(action: (accountPin?: string) => Promise<T>): Promise<{ value: T } | null> {
  try {
    return { value: await action() };
  } catch (err) {
    if (codeOf(err) !== 'invalid_pin') throw err;
  }
  return new Promise((resolve) => {
    appPrompt(t('account_pin.pin_gate_title'), {
      message: t('account_pin.pin_gate_confirm'),
      secure: true,
      keyboard: 'number-pad',
      submitLabel: t('common.confirm'),
      onCancel: () => resolve(null),
      onSubmit: async (typed) => {
        const accountPin = typed.trim();
        if (!canSubmitPin(accountPin)) {
          appAlert(t('account_pin.too_short'));
          return false;
        }
        try {
          resolve({ value: await action(accountPin) });
          return true;
        } catch (err) {
          appAlert(whyNot(err));
          return false;
        }
      },
    });
  });
}
