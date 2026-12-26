import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './icon.tsx';
import type { IconName } from './drawn.ts';

/** How a key is written on the keyboard of whoever reads. */
const isMac = /mac/i.test(navigator.platform);
export function Keys({ of }: { of: string }) {
  return (
    <kbd className="keys" aria-hidden>
      {of
        .split('+')
        .map((k) => (k === 'Ctrl' ? (isMac ? '⌘' : 'Ctrl') : k === 'Shift' ? '⇧' : k))
        .join(isMac ? '' : ' ')}
    </kbd>
  );
}

export type Item = {
  id: string;
  name: string;
  more?: string;
  icon?: IconName;
  mark?: ReactNode;
  keys?: string;
  on?: boolean;
  off?: string;
  line?: boolean;
  run(): void;
};

/**
 * A list that comes out of the button that was touched and goes back into it. The
 * arrows move in it, a letter goes to what begins with it, and Escape closes it.
 */
export function Menu({
  from,
  items,
  label,
  onClose,
  side = 'up',
  wide,
}: {
  from: HTMLElement;
  items: Item[];
  label: string;
  onClose: () => void;
  side?: 'up' | 'down';
  wide?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number; origin: string } | null>(null);
  useLayoutEffect(() => {
    const b = box.current!;
    const r = from.getBoundingClientRect();
    const [w, h] = [b.offsetWidth, b.offsetHeight];
    const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
    const above = side === 'up' ? r.top - h - 8 >= 8 : r.bottom + h + 8 > innerHeight - 8;
    const top = above ? Math.max(8, r.top - h - 8) : Math.min(r.bottom + 8, innerHeight - h - 8);
    setAt({ left, top, origin: `${r.left + r.width / 2 - left}px ${above ? '100%' : '0'}` });
  }, [from, side, items.length]);
  // Only what is seen takes the focus, so it waits for the menu to have its place.
  const placed = !!at;
  useEffect(() => {
    const b = box.current!;
    if (placed) (b.querySelector<HTMLElement>('[aria-checked=true]') ?? b.querySelector<HTMLElement>('[role^=menuitem]'))?.focus();
  }, [placed]);
  useEffect(() => {
    const b = box.current!;
    const out = (e: PointerEvent) => {
      if (!b.contains(e.target as Node) && !from.contains(e.target as Node)) onClose();
    };
    // A touch in a phone never reaches this page, but takes the keyboard with it.
    const away = () => onClose();
    addEventListener('pointerdown', out, true);
    addEventListener('blur', away);
    return () => {
      removeEventListener('pointerdown', out, true);
      removeEventListener('blur', away);
    };
  }, [from, onClose]);
  const move = (e: React.KeyboardEvent) => {
    const all = [...box.current!.querySelectorAll<HTMLElement>('[role^=menuitem]:not([aria-disabled=true])')];
    const i = all.indexOf(document.activeElement as HTMLElement);
    const to = (n: number) => {
      e.preventDefault();
      all[(n + all.length) % all.length]?.focus();
    };
    e.stopPropagation();
    if (e.key === 'ArrowDown') to(i + 1);
    else if (e.key === 'ArrowUp') to(i - 1);
    else if (e.key === 'Home') to(0);
    else if (e.key === 'End') to(all.length - 1);
    else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      onClose();
      from.focus();
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && e.key !== ' ') {
      const next = [...all.slice(i + 1), ...all.slice(0, i + 1)].find((it) => it.dataset.name?.toLowerCase().startsWith(e.key.toLowerCase()));
      next?.focus();
    }
  };
  // At the end of the page: inside something that moves, a fixed place would be counted from there.
  return createPortal(
    <div
      ref={box}
      className="menu"
      role="menu"
      aria-label={label}
      onKeyDown={move}
      style={{ left: at?.left ?? 0, top: at?.top ?? 0, transformOrigin: at?.origin, visibility: at ? undefined : 'hidden', width: wide }}
    >
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          className={it.line ? 'item line' : 'item'}
          role={it.on === undefined ? 'menuitem' : 'menuitemradio'}
          aria-checked={it.on}
          aria-disabled={it.off ? true : undefined}
          data-name={it.name}
          tabIndex={-1}
          onClick={() => {
            if (it.off) return;
            onClose();
            it.run();
          }}
        >
          {it.mark ?? (it.icon ? <Icon name={it.icon} /> : null)}
          <span className="words">
            <span>{it.name}</span>
            {it.off || it.more ? <small>{it.off ?? it.more}</small> : null}
          </span>
          {it.on ? <Icon name="check" className="tick" /> : it.keys ? <Keys of={it.keys} /> : null}
        </button>
      ))}
    </div>,
    document.body,
  );
}

/** A button that opens a list. */
export function MenuButton({
  label,
  className = 'tool',
  items,
  children,
  side,
  wide,
  keys,
  name,
}: {
  label: string;
  className?: string;
  items: () => Item[];
  children: ReactNode;
  side?: 'up' | 'down';
  wide?: number;
  keys?: string;
  name?: string;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        ref={button}
        type="button"
        className={className}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        data-tip={open ? undefined : label}
        data-keys={keys}
        data-menu={name}
        onClick={() => setOpen(!open)}
      >
        {children}
      </button>
      {open && button.current ? (
        <Menu from={button.current} items={items()} label={label} onClose={() => setOpen(false)} side={side} wide={wide} />
      ) : null}
    </>
  );
}
