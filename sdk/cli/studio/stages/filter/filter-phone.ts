import { QuietPhone } from '../../phones/quiet-phone.ts';
import { store } from '../../store.ts';
import type { Heard } from '@/data/lens/run-web';
import { load } from './recipe.ts';

/** What a phone looks at: the pictures of the app, the camera of this computer, or a picture of its own. */
export const SAMPLES = ['friends', 'bay', 'table'] as const;
export type Shows = (typeof SAMPLES)[number] | 'camera' | 'own';

export class FilterPhone extends QuietPhone {
  readonly shows = store<{ at: Shows; own: ImageBitmap | null }>({ at: SAMPLES[(this.id - 1) % SAMPLES.length], own: null });
  /** How it goes on the card of this computer. */
  readonly card = store<{ took: number | null; heard: Heard | null }>({ took: null, heard: null });

  protected override load(): void {
    super.load();
    void load();
  }
}
