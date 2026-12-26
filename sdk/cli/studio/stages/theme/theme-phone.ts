import { store } from '../../store.ts';
import { Phone, type Set } from '../../phones/phone.ts';
import { load } from './design.ts';

export const SCREENS = ['chat', 'list', 'settings'] as const;
export type Shows = (typeof SCREENS)[number];

/** A phone that wears the theme. Nothing of it runs: a theme is only a file, and all of this is drawn here. */
export class ThemePhone extends Phone {
  readonly shows = store<{ at: Shows }>({ at: SCREENS[Math.floor((this.id - 1) / 2) % SCREENS.length] });
  private shown = '';

  get host(): string {
    return `p${this.id}.localhost`;
  }
  get folder(): string {
    return this.shown;
  }
  protected load(): void {
    if (!this.round) return;
    this.shown = this.round.folder;
    void load();
    this.now.set({ painted: true });
  }
  protected changed(_next: Set, _before: Set): void {}
  protected linked(): void {}
}
