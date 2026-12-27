import { useCallback, useEffect, useRef, useState } from 'react';
import type { IconName } from '../drawn.ts';
import { ask, host, keep } from '../host.ts';
import { Icon } from '../icon.tsx';
import { Problem } from './problem.tsx';
import { use } from '../store.ts';
import { say as toast, ui } from '../ui.ts';
import { AirPanel } from './air.tsx';
import { Begin } from './begin.tsx';
import { RulesPanel } from './rules.tsx';
import { Card } from './card.tsx';
import { chooseAll, copyChosen, flipClock, give, goTo, groupChosen, lockChosen, removeChosen, seeAll, step, take } from './does.ts';
import { GroundPanel } from './ground.tsx';
import { Hand, shown } from './hand.ts';
import { Over } from './over.ts';
import { isDrawing, play, prepare, stop } from './play.ts';
import { colorOf } from './scene.ts';
import { Shelf } from './shelf.tsx';
import { Strip, useIt } from './strip.tsx';
import { allPieces, cameIn, isOpen, keepEye, listen, now, openWorld, say, work, type Mode } from './work.ts';
import { useWorldWords, wordsNow } from './words.ts';
import './world.css';

export { see } from './see.ts';

const MODES: readonly { id: Mode; icon: IconName; keys: string }[] = [
  { id: 'things', icon: 'cube', keys: '1' },
  { id: 'ground', icon: 'brush', keys: '2' },
  { id: 'air', icon: 'weather', keys: '3' },
  { id: 'rules', icon: 'trophy', keys: '4' },
];

/** The place where a world is made with the hands. */
export default function World() {
  const w = useWorldWords();
  const worlds = use(host, (h) => h.worlds);
  const inGame = use(host, (h) => !!h.round?.worlds?.files.length);
  const { file, mode, playing, falls, alone, armed } = use(work, (s) => s);
  const here = use(ui, (u) => u.place === 'world');
  const [trouble, setTrouble] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  const [begins, setBegins] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const game = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const hand = useRef<Hand | null>(null);
  const over = useRef<Over | null>(null);
  const lang = use(ui, (u) => u.lang);

  const open = useCallback(async (name: string) => {
    setTrouble(null);
    hand.current?.close();
    hand.current = over.current = null;
    work.set({ file: null });
    try {
      await openWorld(name, canvas.current!);
      keep('world', name);
      hand.current = new Hand(room.current!);
      over.current = new Over(svg.current!, hand.current);
      prepare();
    } catch (e) {
      console.error(e);
      setTrouble((e as Error).message);
    }
  }, []);
  // The handles say what they are in the language of now.
  useEffect(() => {
    if (hand.current) over.current = new Over(svg.current!, hand.current);
  }, [lang]);

  useEffect(() => {
    const was = host.get().saved?.world;
    const first = worlds.find((it) => it.file === was) ?? worlds[0];
    if (first) void open(first.file);
    const stops = [listen()];
    return () => stops.forEach((s) => s());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only once: from then on it is whoever builds that says which
  }, []);
  // The one that was open is no longer there, or has another name.
  useEffect(() => {
    if (file && worlds.length && !worlds.some((it) => it.file === file)) void open(worlds[0].file);
  }, [worlds, file, open]);

  // ---- the picture, for as long as this is what is looked at
  useEffect(() => {
    if (!here || !file) return;
    const box = room.current!;
    const css = getComputedStyle(document.documentElement);
    const wear = () => {
      const { view } = now();
      view.chosen.color = colorOf(css.getPropertyValue('--main').trim() || '#7856E5');
      view.over.color = colorOf('#ffffff');
    };
    wear();
    const stopWear = ui.hear(wear);
    const fit = () => now().view.size(box.clientWidth, box.clientHeight);
    const look = new ResizeObserver(() => !work.get().playing && fit());
    look.observe(box);
    fit();
    let asked = 0;
    let last = performance.now();
    const frame = (at: number) => {
      asked = requestAnimationFrame(frame);
      const ms = at - last;
      last = at;
      if (!isOpen() || isDrawing() || (work.get().playing && !work.get().falls)) return;
      const { view, space } = now();
      view.eye.floor = (x, z) => space.height(x, z) ?? -Infinity;
      if (!work.get().playing) hand.current?.step();
      view.draw(ms);
      over.current?.update();
    };
    asked = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(asked);
      look.disconnect();
      stopWear();
      keepEye();
      if (work.get().playing) stop();
    };
  }, [here, file]);
  const version = use(work, (s) => s.version);
  useEffect(() => {
    if (!file || !isOpen()) return;
    const { doc, view } = now();
    view.line('chosen', doc.chosen);
  }, [version, file]);

  // ---- the keyboard
  useEffect(() => {
    if (!here) return;
    const down = (e: KeyboardEvent) => {
      if (ui.get().palette || ui.get().sending || !isOpen()) return;
      if (work.get().playing) {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          stop();
        }
        return;
      }
      const writing = (e.target as HTMLElement).closest?.('input:not([type=checkbox], [type=range], [type=color]), textarea');
      if (writing || takes(e)) return;
      // Whoever goes about with Tab sees where they are. Nobody else needs a line around the whole world.
      if (e.key === 'Tab') room.current?.setAttribute('data-keys', '');
      if (press(e, hand.current, canvas.current!, game.current!)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (!isOpen()) return;
      hand.current?.fly(e.code, false);
      if (e.code === 'Space') hand.current?.holdSpace(false);
      now().view.eye.fast = e.shiftKey;
    };
    // The page of the game has the keyboard, and gives this one back.
    const within = (e: Event) => {
      if (work.get().playing && (e as CustomEvent<{ code?: string }>).detail.code === 'Escape') {
        stop();
        room.current?.focus({ preventScroll: true });
      }
    };
    addEventListener('zwo:key', within);
    addEventListener('keydown', down, true);
    addEventListener('keyup', up, true);
    return () => {
      removeEventListener('zwo:key', within);
      removeEventListener('keydown', down, true);
      removeEventListener('keyup', up, true);
    };
  }, [here]);

  const came = use(cameIn, (c) => c.at);
  useEffect(() => {
    if (came) toast(wordsNow().cameIn);
  }, [came]);

  const drop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDropping(false);
    const where = canvas.current!.getBoundingClientRect();
    const [x, y] = [e.clientX - where.left, e.clientY - where.top];
    for (const it of e.dataTransfer.files) {
      if (!/\.glb$/i.test(it.name)) {
        toast(w.notModel);
        continue;
      }
      const slug =
        it.name
          .replace(/\.glb$/i, '')
          .normalize('NFD')
          .replace(/\p{M}/gu, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^[^a-z]+|-+$/g, '')
          .slice(0, 40) || 'modelo';
      const bytes = new Uint8Array(await it.arrayBuffer());
      let raw = '';
      for (let i = 0; i < bytes.length; i += 32768) raw += String.fromCharCode(...bytes.subarray(i, i + 32768));
      const got = await ask<{ ok: boolean }>('model', { name: `${slug}.glb`, data: btoa(raw) }).catch(() => ({ ok: false }));
      if (!got.ok) {
        toast(w.notModel);
        continue;
      }
      // It stands where it was let go, as soon as the project has it.
      for (let i = 0; i < 100 && !allPieces()[`my.${slug}`]; i++) await new Promise((r) => setTimeout(r, 100));
      if (isOpen() && !work.get().playing && allPieces()[`my.${slug}`]) {
        work.set({ mode: 'things', armed: `my.${slug}` });
        hand.current?.putDown(false, x, y);
        work.set({ armed: null });
      }
      toast(w.modelIn(slug));
    }
  };

  const ready = !!file;
  const piece = armed ? allPieces()[armed] : undefined;
  return (
    <section
      className={`world${playing ? ' playing' : ''}`}
      aria-label={w.world}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setDropping(false)}
      onDrop={(e) => void drop(e)}
    >
      <div ref={room} className="w-room" tabIndex={0} role="application" aria-label={ready ? w.place(w.chosen(now().doc.chosen.size)) : w.world}>
        <canvas ref={canvas} />
      </div>
      <div ref={game} className={falls ? 'w-game opens' : 'w-game'} />
      <svg ref={svg} className="w-over" aria-hidden={playing} />
      <Shows />
      {ready && !playing ? (
        <>
          <div className="w-drawer">
            <div className="w-modes" role="tablist" aria-label={w.world}>
              {MODES.map((m) => (
                <button key={m.id} type="button" role="tab" aria-selected={mode === m.id} data-keys={m.keys} onClick={() => work.set({ mode: m.id, armed: null })}>
                  <Icon name={m.icon} size={17} />
                  {w.modes[m.id]}
                </button>
              ))}
            </div>
            {mode === 'things' ? <Shelf hand={hand} /> : mode === 'ground' ? <GroundPanel /> : mode === 'air' ? <AirPanel /> : <RulesPanel />}
          </div>
          <Card />
          <Strip onPlay={() => void play(canvas.current!, game.current!)} onOpen={(f) => void open(f)} onNew={() => setBegins(true)} />
          {piece ? (
            <p className="w-hint" role="status">
              {w.armed(say(piece.name).toLowerCase())}
            </p>
          ) : null}
          <Problem />
        </>
      ) : null}
      {playing ? (
        <div className="w-back">
          <button type="button" onClick={stop}>
            {w.playing}
          </button>
          {alone ? <span role="status">{w.whyAlone[alone]}</span> : null}
          {alone === 'other' && inGame ? (
            <button type="button" className="does" onClick={() => void useIt(file!, w.begin).then((ok) => ok && stop())}>
              {w.begin.useIt}
            </button>
          ) : null}
        </div>
      ) : null}
      {begins && !playing ? <Begin onOpen={(f) => void open(f)} onClose={() => setBegins(false)} /> : null}
      {ready ? null : trouble === null ? (
        <p className="w-opens" role="status">
          {w.opens}
        </p>
      ) : (
        // Whatever went wrong with one world, the others are still a touch away.
        <div className="w-broken" role="alert">
          <strong>{w.notOpen}</strong>
          <p>{trouble}</p>
          <div className="w-row">
            {worlds.map((it) => (
              <button key={it.file} type="button" className="tool" onClick={() => void open(it.file)}>
                {it.file.split('/').pop()!.replace('.world.json', '')}
              </button>
            ))}
            <button type="button" className="primary" onClick={() => setBegins(true)}>
              {w.begin.title}
            </button>
          </div>
        </div>
      )}
      {dropping ? <p className="w-dropping">{w.dropModel}</p> : null}
      <p className="w-aloud" role="status">
        {ready && version ? told() : ''}
      </p>
    </section>
  );
}
/** What is chosen, for whoever listens to the screen. */
function told(): string {
  const { doc } = now();
  const all = doc.chosenThings;
  if (all.length !== 1) return doc.chosen.size ? wordsNow().chosen(doc.chosen.size) : '';
  const [x, y, z] = all[0].at.map((v) => Math.round(v * 10) / 10);
  return `${say(allPieces()[all[0].piece]?.name ?? { pt: all[0].piece, en: all[0].piece })}, ${x} ${y} ${z}`;
}

/** The number beside the pointer, and the box that is drawn around things. */
function Shows() {
  const { chip, box } = use(shown, (s) => s);
  return (
    <>
      {box ? <i className="w-box" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} /> : null}
      {chip ? (
        <span className={chip.wrong ? 'w-chip wrong' : 'w-chip'} style={{ transform: `translate(${Math.round(chip.x + 18)}px, ${Math.round(chip.y - 34)}px)` }}>
          {chip.text}
        </span>
      ) : null}
    </>
  );
}

/** What each key does in the world. Answers whether it was one of them. */
/** Whether a key is for what has the focus, and not for the world: a menu, a number, or a button that somebody got to with Tab. */
function takes({ key, target }: KeyboardEvent): boolean {
  const it = target as HTMLElement;
  if (it.closest?.('[role=menu], [role=dialog]')) return true;
  if (it.matches?.('[role=slider], input, select')) return /^(Arrow|Page|Home|End|Enter|Escape| $)/.test(key);
  return /^(Enter| )$/.test(key) && !!it.matches?.('button:focus-visible, summary:focus-visible, a:focus-visible');
}

function press(e: KeyboardEvent, hand: Hand | null, canvas: HTMLCanvasElement, game: HTMLElement): boolean {
  if (!hand) return false;
  const { doc, view } = now();
  const ctrl = e.ctrlKey || e.metaKey;
  view.eye.fast = e.shiftKey;
  if (ctrl) {
    switch (e.code) {
      case 'KeyZ':
        if (hand.busy) hand.cancel();
        else if (e.shiftKey) doc.redo();
        else doc.undo();
        return true;
      case 'KeyY':
        doc.redo();
        return true;
      case 'KeyC':
        take();
        return true;
      case 'KeyX':
        take();
        removeChosen();
        return true;
      case 'KeyV':
        void give();
        return true;
      case 'KeyD':
        copyChosen();
        return true;
      case 'KeyA':
        chooseAll();
        return true;
      case 'KeyG':
        groupChosen();
        return true;
      default:
        return false;
    }
  }
  if (!e.altKey && hand.fly(e.code, true)) return true;
  const small = e.shiftKey;
  switch (e.key) {
    case 'Escape':
      if (hand.cancel()) return true;
      if (work.get().armed) work.set({ armed: null });
      else if (work.get().inside) work.set({ inside: null });
      else doc.choose([]);
      return true;
    case 'Delete':
    case 'Backspace':
      removeChosen();
      return true;
    case 'ArrowLeft':
      hand.nudge(-1, 0, 0, small);
      return true;
    case 'ArrowRight':
      hand.nudge(1, 0, 0, small);
      return true;
    case 'ArrowUp':
      hand.nudge(0, 0, 1, small);
      return true;
    case 'ArrowDown':
      hand.nudge(0, 0, -1, small);
      return true;
    case 'PageUp':
      hand.nudge(0, 1, 0, small);
      return true;
    case 'PageDown':
      hand.nudge(0, -1, 0, small);
      return true;
    case 'Home':
      seeAll();
      return true;
    case ',':
      step(-1);
      return true;
    case '.':
      step(1);
      return true;
    case '[':
      hand.brush(1 / 1.15);
      return true;
    case ']':
      hand.brush(1.15);
      return true;
    case '/':
      work.set({ mode: 'things' });
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-w-search]')?.focus());
      return true;
  }
  switch (e.code) {
    case 'Space':
      hand.holdSpace(true);
      return true;
    case 'KeyF':
      if (doc.chosen.size) goTo(doc.chosen);
      else seeAll();
      return true;
    case 'KeyR':
      hand.turn(e.shiftKey ? -15 : 15);
      return true;
    case 'KeyG':
      groupChosen();
      return true;
    case 'KeyL':
      // With Shift it is the language of the Studio.
      if (e.shiftKey) return false;
      lockChosen();
      return true;
    case 'KeyN':
      work.set(({ snaps }) => ({ snaps: !snaps }));
      return true;
    case 'KeyT':
      flipClock();
      return true;
    case 'KeyP':
      void play(canvas, game);
      return true;
    case 'Digit1':
    case 'Digit2':
    case 'Digit3':
    case 'Digit4':
      if (e.shiftKey) return false;
      work.set({ mode: MODES[Number(e.code.slice(5)) - 1].id, armed: null });
      return true;
    default:
      return false;
  }
}
