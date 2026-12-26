import { QuietPhone } from '../../phones/quiet-phone.ts';
import { store } from '../../store.ts';
import { load } from './design.ts';

export const SCREENS = ['chat', 'list', 'settings'] as const;
export type Shows = (typeof SCREENS)[number];

/** A phone that wears the theme. Two by two they are on the same screen, one by day and one by night. */
export class ThemePhone extends QuietPhone {
  readonly shows = store<{ at: Shows }>({ at: SCREENS[Math.floor((this.id - 1) / 2) % SCREENS.length] });

  protected override load(): void {
    super.load();
    void load();
  }
}
