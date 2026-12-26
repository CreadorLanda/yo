import { ApiError } from '@/data/api/client';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/** Why the team could not do something. `late`: how it is said that it was done or decided meanwhile. */
export function sayWrong(e: unknown, late = 'review.late'): void {
  const word = e instanceof ApiError ? e.code : '';
  showToast(t(word === 'forbidden' ? 'review.not_yours' : word === 'wrong_state' ? late : 'gallery.failed'), 'error', 5000);
}
