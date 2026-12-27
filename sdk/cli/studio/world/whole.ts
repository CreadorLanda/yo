import { host } from '../host.ts';
import { GamePhone, type Ask, type Frame } from '../phones/game-phone.ts';
import type { Set } from '../phones/phone.ts';
import { Table } from '../phones/table.ts';
import type { Screen } from '../phones/devices.ts';

/** It opened no world at all, or another one, when so much time has gone by since its first picture. */
const SAYS_WHICH = 400;

/**
 * The game as it is, with its script, in the place of the world that is being made. It is a phone like those on the table,
 * without the phone around it and at a table of its own: what happens in it touches nobody else, and is forgotten.
 */
export class Whole extends GamePhone {
  protected override table = new Table(() => 1);

  constructor(
    set: Set,
    private readonly room: HTMLElement,
    /** The file, and its text with the place where one falls. */
    private readonly file: string,
    private readonly text: string,
  ) {
    super(1, set, {}, null);
  }
  override get host(): string {
    return 'p1-world.localhost';
  }
  override get screen(): Screen {
    const none = [0, 0, 0, 0] as const;
    return { w: this.room.clientWidth, h: this.room.clientHeight, dots: devicePixelRatio, corner: 0, safe: none, strip: 0, insets: [...none], camera: null };
  }
  protected override worlds(): Iterable<[file: string, text: string]> {
    return [...super.worlds()].filter(([file]) => file !== this.file).concat([[this.file, this.text]]);
  }
  /** Nobody covers it, and there is no chat to send anything to. */
  protected override get stopped(): boolean {
    return false;
  }
  protected override asks(frame: Frame, { id }: Ask): void {
    this.tell(frame, { id, value: false });
  }

  /** Opens it, and answers whether this world is there to be played in. */
  async opens(gone: () => boolean): Promise<boolean> {
    this.mount(this.room);
    this.run(host.get().round);
    for (;;) {
      const { painted, trouble, open } = this.now.get();
      if (gone() || trouble || !open) return false;
      if (painted) break;
      await new Promise((r) => setTimeout(r, 40));
    }
    for (let t = 0; t < SAYS_WHICH && !this.follows.has(this.file); t += 50) await new Promise((r) => setTimeout(r, 50));
    return this.follows.has(this.file);
  }
  /** The keys are for the game from now on. */
  takesKeys(): void {
    this.room.querySelector('iframe')?.focus();
  }
}
