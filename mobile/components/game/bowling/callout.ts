import { AccessibilityInfo } from 'react-native';

import { t } from '@/i18n';

export interface Callout {
  text: string;
  /** All the pins: said in gold, as the tables do when a game calls. */
  gold: boolean;
}

/** Says what a ball did. `fresh` is a ball thrown at a full new rack. */
export function callOut(pins: number, cleared: boolean, fresh: boolean, gutter: boolean): Callout {
  const text = cleared
    ? t(fresh ? 'bowling.strike' : 'bowling.spare')
    : fresh && pins === 9
      ? t('bowling.almost')
      : gutter && pins === 0
        ? t('bowling.gutter')
        : pins === 0
          ? t('bowling.none')
          : pins === 1
            ? t('bowling.pins_one')
            : t('bowling.pins', { n: pins });
  AccessibilityInfo.announceForAccessibility(text);
  return { text, gold: cleared };
}

/** Worth seeing again: all of them, or all but one of a full rack. */
export const worthReplay = (pins: number, cleared: boolean, fresh: boolean) => cleared || (fresh && pins === 9);
