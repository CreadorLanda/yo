import { AccessibilityInfo } from 'react-native';

import { t } from '@/i18n';

/** How long the call-out stays before the next ball. */
export const CALLOUT_MS = 1100;

/** Says what a ball did. `fresh` is a ball thrown at a full new rack. */
export function callOut(pins: number, cleared: boolean, fresh: boolean, gutter: boolean): string {
  const text = cleared
    ? t(fresh ? 'bowling.strike' : 'bowling.spare')
    : gutter
      ? t('bowling.gutter')
      : pins === 0
        ? t('bowling.none')
        : pins === 1
          ? t('bowling.pins_one')
          : t('bowling.pins', { n: pins });
  AccessibilityInfo.announceForAccessibility(text);
  return text;
}
