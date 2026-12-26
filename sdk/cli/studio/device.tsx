import { useCallback, useEffect, useRef, useState } from 'react';
import { actionOf } from './actions.ts';
import { ask, host } from './host.ts';
import { Icon } from './icon.tsx';
import { Qr } from './qr.tsx';
import { use } from './store.ts';
import { ui } from './ui.ts';
import { Going, lang, Link, Progress, SignIn, stopAsking, useEscape, whyOf } from './ways.tsx';
import { useWords } from './words/index.ts';

/** The same thing on a real phone. It opens with a code, and from then on it changes there each time that something is saved. */
export function DeviceButton() {
  const w = useWords();
  const device = use(host, (h) => h.device);
  const open = use(ui, (u) => u.device);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => ui.set({ device: false }), []);
  const there = !!device?.seen && device.step !== 'broke';
  return (
    <>
      <button
        ref={button}
        type="button"
        className={open ? 'tool on' : 'tool'}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-tip={open ? undefined : w.ways.phoneMore}
        data-keys={actionOf('device').keys}
        onClick={() => ui.set({ device: !open })}
      >
        <Icon name="phone" size={17} />
        <span className="value">{w.onPhone}</span>
        {device ? <i className={there ? 'knot-of' : 'knot-of waits'} /> : null}
      </button>
      {open ? <Card from={button.current!} onClose={close} /> : null}
    </>
  );
}

function Card({ from, onClose }: { from: HTMLElement; onClose: () => void }) {
  const w = useWords();
  useEscape(onClose);
  const { device, login, sending } = use(host, (h) => h);
  const [broke, setBroke] = useState<{ what: string; why?: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const begin = () => {
    setBroke(null);
    ask('phone', { lang: lang() }).catch((e: unknown) => host.get().device?.step !== 'broke' && setBroke(whyOf(e)));
  };
  useEffect(() => {
    if (!host.get().device) begin();
    box.current?.focus();
    const out = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node) && !from.contains(e.target as Node)) onClose();
    };
    addEventListener('pointerdown', out, true);
    return () => {
      removeEventListener('pointerdown', out, true);
      stopAsking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- it begins once, when it opens
  }, []);
  const at = from.getBoundingClientRect();
  const wrong = broke ?? (device?.step === 'broke' ? { what: device.why ?? '' } : null);
  return (
    <div
      ref={box}
      className="card device"
      role="dialog"
      aria-label={w.onPhone}
      tabIndex={-1}
      style={{ top: at.bottom + 8, right: Math.max(8, innerWidth - at.right - 60) }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {login ? (
        <SignIn />
      ) : wrong ? (
        <>
          <h2>{w.ways.notThere}</h2>
          <p>{[wrong.what, 'why' in wrong ? wrong.why : ''].filter(Boolean).join(' ')}</p>
          <button type="button" className="primary" onClick={begin}>
            {w.ways.again}
          </button>
        </>
      ) : !device || !device.link ? (
        <>
          <h2>{w.onPhone}</h2>
          <Going>{w.ways.opens}</Going>
        </>
      ) : (
        <>
          <h2>{device.seen ? w.ways.there : w.onPhone}</h2>
          <p>{device.seen ? w.ways.thereMore : w.ways.scan}</p>
          {device.seen ? null : <Qr of={device.link} size={196} label={w.ways.scan} />}
          {device.seen ? null : <Link to={device.link} />}
          {device.step === 'sends' || device.step === 'opens' ? <Progress key={device.turn} sending={sending} /> : null}
          <p className="quiet">{device.seen ? null : w.ways.onlyYou}</p>
          <button
            type="button"
            className="tool line"
            onClick={() => {
              void ask('phone-stop').catch(() => {});
              onClose();
            }}
          >
            {w.ways.stop}
          </button>
        </>
      )}
    </div>
  );
}
