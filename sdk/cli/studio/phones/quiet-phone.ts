import { Phone } from './phone.ts';

/** A phone with a thing on it that runs nothing: all of what it shows is drawn by the Studio itself. */
export class QuietPhone extends Phone {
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
    this.now.set({ painted: true });
  }
  protected changed(): void {}
  protected linked(): void {}
}
