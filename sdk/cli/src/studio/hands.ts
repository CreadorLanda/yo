import type { Tab } from '../chrome/browser.ts';
import type { Finger } from './protocol.ts';

/**
 * What the command line can do to the page of the Studio that the page cannot do
 * to itself: touch a phone as a finger does, make its processor slow, know how
 * much memory it holds. It needs the window to be one that the command line
 * opened (chrome/browser.ts).
 */
export class Hands {
  private readonly slowed = new Map<string, number>();
  private constructor(readonly tab: Tab) {}

  static async on(tab: Tab): Promise<Hands> {
    const hands = new Hands(tab);
    tab.on('Runtime.bindingCalled', ({ name, payload }) => {
      if (name === 'zwoHands') hands.do(JSON.parse(payload as string) as Finger | Slow);
    });
    // A page of a phone that is opened anew is another process, at full speed again.
    tab.on('Target.attachedToTarget', () => setTimeout(() => hands.slowAgain(), 0));
    await tab.cmd('Runtime.addBinding', { name: 'zwoHands' });
    // The page may have been there before the hands were.
    await tab.value(`dispatchEvent(new Event('zwo:hands'))`).catch(() => {});
    return hands;
  }

  private do(m: Finger | Slow): void {
    if (m.type === 'slow') {
      this.slowed.set(m.host, m.rate);
      return this.slowAgain();
    }
    // In the order they come: each one is written to the browser before the next is read.
    void this.tab.cmd('Input.dispatchTouchEvent', { type: m.type, touchPoints: m.points }).catch(() => {});
  }
  private slowAgain(): void {
    for (const [host, rate] of this.slowed) {
      const session = this.tab.frames.get(host);
      if (session) void this.tab.browser.send('Emulation.setCPUThrottlingRate', { rate }, session).catch(() => {});
    }
  }

  /** What the program of one phone holds in memory, in bytes. */
  async memory(host: string): Promise<number | null> {
    const session = this.tab.frames.get(host);
    if (!session) return null;
    try {
      await this.tab.browser.send('Performance.enable', {}, session);
      const { metrics } = await this.tab.browser.send<{ metrics: { name: string; value: number }[] }>('Performance.getMetrics', {}, session);
      return metrics.find((m) => m.name === 'JSHeapUsedSize')?.value ?? null;
    } catch {
      return null;
    }
  }
}

/** The processor of one phone, so many times slower than this computer's. */
export type Slow = { type: 'slow'; host: string; rate: number };
