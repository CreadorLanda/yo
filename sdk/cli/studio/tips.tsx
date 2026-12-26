import { useEffect, useState } from 'react';
import { Keys } from './menu.tsx';

/** What a button does, and its key, said to whoever waits over it or comes to it with the keyboard. */
const AFTER = 420;
/** Once one was shown, the next ones come at once: the person is looking for something. */
const STAYS_WARM = 500;

export function Tips() {
  const [tip, setTip] = useState<{ text: string; keys?: string; x: number; y: number; below: boolean } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let on: Element | null = null;
    let last = -Infinity;
    const show = (it: HTMLElement, wait: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const text = it.dataset.tip;
        if (!text || !it.isConnected) return;
        const r = it.getBoundingClientRect();
        const below = r.top < 60;
        setTip({ text, keys: it.dataset.keys, x: r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, below });
      }, wait);
    };
    const hide = () => {
      clearTimeout(timer);
      if (on) last = performance.now();
      on = null;
      setTip(null);
    };
    const over = (e: Event) => {
      const it = (e.target as Element | null)?.closest?.('[data-tip]') ?? null;
      if (it === on) return;
      if (!it) return on ? hide() : undefined;
      const warm = !!on || performance.now() - last < STAYS_WARM;
      on = it;
      setTip(null);
      show(it as HTMLElement, warm ? 0 : AFTER);
    };
    const focus = (e: FocusEvent) => {
      const it = e.target as HTMLElement;
      if (it.matches?.('[data-tip]:focus-visible')) {
        on = it;
        show(it, 0);
      }
    };
    addEventListener('pointerover', over);
    addEventListener('pointerdown', hide, true);
    addEventListener('keydown', hide, true);
    addEventListener('focusin', focus);
    document.addEventListener('pointerleave', hide);
    addEventListener('blur', hide);
    return () => {
      clearTimeout(timer);
      removeEventListener('pointerover', over);
      removeEventListener('pointerdown', hide, true);
      removeEventListener('keydown', hide, true);
      removeEventListener('focusin', focus);
      document.removeEventListener('pointerleave', hide);
      removeEventListener('blur', hide);
    };
  }, []);
  if (!tip) return null;
  // Held inside the page, however near its edge the button is.
  const half = tip.text.length * 3.6 + 40;
  return (
    <div
      className={tip.below ? 'tip below' : 'tip'}
      role="presentation"
      style={{ left: Math.min(Math.max(tip.x, half), innerWidth - half), top: tip.y }}
    >
      {tip.text}
      {tip.keys ? <Keys of={tip.keys} /> : null}
    </div>
  );
}
