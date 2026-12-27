import { useEffect, useRef, useState } from 'react';
import { lang } from './work.ts';

/** A number inside a sentence. It is dragged from side to side, moved with the arrows, or written after a click. */
export function Num({
  value,
  min,
  max,
  step,
  unit = '',
  label,
  onBegin,
  onChange,
  onEnd,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  label: string;
  onBegin(): void;
  onChange(v: number): void;
  onEnd(put: boolean): void;
}) {
  const [writes, setWrites] = useState(false);
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (writes) input.current?.select();
  }, [writes]);
  const places = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
  const hold = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  const tidy = (v: number) => Math.round(v * 1000) / 1000;
  const text = value.toLocaleString(lang() === 'pt' ? 'pt-PT' : 'en', { maximumFractionDigits: Math.max(places, 2), useGrouping: false });
  const set = (v: number) => {
    onBegin();
    onChange(tidy(v));
    onEnd(true);
  };
  if (writes)
    return (
      <input
        ref={input}
        className="num writes"
        aria-label={label}
        defaultValue={text}
        size={Math.max(2, text.length)}
        inputMode="decimal"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            e.currentTarget.value = text;
            setWrites(false);
          }
        }}
        onBlur={(e) => {
          const v = Number(e.currentTarget.value.replace(',', '.'));
          setWrites(false);
          if (Number.isFinite(v) && e.currentTarget.value.trim() && v !== value) set(Math.min(max, Math.max(min, v)));
        }}
      />
    );
  return (
    <span
      className="num"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${text} ${unit}`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.focus();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, from: value, moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const by = e.clientX - d.x;
        if (!d.moved) {
          if (Math.abs(by) < 3) return;
          d.moved = true;
          onBegin();
        }
        // A few points of the screen for each step, and more of them for a careful hand.
        onChange(tidy(hold(d.from + Math.trunc(by / (e.shiftKey ? 18 : 6)) * step)));
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (!d) return;
        if (d.moved) onEnd(true);
        else setWrites(true);
      }}
      onPointerCancel={() => {
        if (drag.current?.moved) onEnd(false);
        drag.current = null;
      }}
      onKeyDown={(e) => {
        const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
        if (e.key === 'Enter') setWrites(true);
        else if (e.key === 'Escape' && drag.current?.moved) {
          drag.current = null;
          onEnd(false);
        } else if (by) set(hold(value + by * step));
        else return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {text}
      {unit ? <i>{unit === '%' || unit === '°' ? unit : ` ${unit}`}</i> : null}
    </span>
  );
}

/** A line that is dragged, for what has no unit that anybody thinks in. */
export function Slide({ label, value, min = 0, max = 1, step = 0.01, shown, onBegin, onChange, onEnd }: { label: string; value: number; min?: number; max?: number; step?: number; shown?: string; onBegin?(): void; onChange(v: number): void; onEnd?(): void }) {
  const part = ((value - min) / (max - min)) * 100;
  return (
    <label className="slide">
      <span>
        {label}
        {shown ? <em>{shown}</em> : null}
      </span>
      <input
        type="range"
        {...{ min, max, step, value }}
        style={{ '--part': `${part}%` } as React.CSSProperties}
        onPointerDown={onBegin}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
        onPointerUp={onEnd}
        onBlur={onEnd}
      />
    </label>
  );
}
