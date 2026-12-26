import { useEffect, useRef, useState } from 'react';
import { heightOf, surface } from '../../../world/src/land.ts';
import type { Both, V3 } from '../../../world/src/piece.ts';
import { Doc } from '../../src/world/doc.ts';
import { begin, type Recipe } from '../../src/world/recipes.ts';
import { ask, host } from '../host.ts';
import { Icon } from '../icon.tsx';
import { say as toast } from '../ui.ts';
import { lang, say } from './work.ts';
import { useWorldWords } from './words.ts';

/** Another world of the project: empty ground, or a small game that is whole and becomes whatever one makes of it. */
const EMPTY: readonly { id: string; recipe: Recipe; name: Both }[] = [
  { id: 'flat', recipe: 'flat', name: { pt: 'Plano', en: 'Flat' } },
  { id: 'beach', recipe: 'island', name: { pt: 'Praia', en: 'Beach' } },
  { id: 'hill', recipe: 'hills', name: { pt: 'Colinas', en: 'Hills' } },
];
type Ready = { id: string; title: Both; about: Both };

/** The land by itself, as the editor makes it, with nothing on it. */
function emptyOf(recipe: Recipe): string {
  const doc = new Doc('{ "format": "zwo.world", "version": 1, "name": "Mundo" }');
  begin(doc, recipe, Math.floor(Math.random() * 1000), { side: 120, grows: false });
  // Eight people fit in a room, and none of them begins inside another.
  const { at, turn } = doc.starts[0];
  const a = (turn * Math.PI) / 180;
  const land = surface(doc.land!);
  const starts = Array.from({ length: 8 }, (_, i) => {
    const [x, z] = [((i % 4) - 1.5) * 1.4, -Math.floor(i / 4) * 1.6];
    const to = [at[0] + Math.cos(a) * x + Math.sin(a) * z, at[2] - Math.sin(a) * x + Math.cos(a) * z];
    return { at: [to[0], heightOf(land, to[0], to[1]), to[1]].map((v) => Math.round(v * 100) / 100) as V3, turn };
  });
  doc.set({ starts });
  return doc.text;
}

/** Among templates it matters that they are in 3D. Here everything is. */
function plain(title: Both): Both {
  const without = (s: string) => {
    const it = s.replace(/\b3D\b/, '').trim();
    return it[0].toUpperCase() + it.slice(1);
  };
  return { pt: without(title.pt), en: without(title.en) };
}

export function Begin({ onOpen, onClose }: { onOpen(file: string): void; onClose(): void }) {
  const w = useWorldWords();
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<readonly Ready[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    ask<{ all: Ready[] }>('begins')
      .then((it) => setReady(it.all))
      .catch(() => {});
    box.current?.querySelector<HTMLElement>('button')?.focus();
  }, []);
  const make = async (name: string, how: { text?: string; from?: string }) => {
    if (busy) return;
    setBusy(true);
    try {
      const { file } = await ask<{ file: string }>('newWorld', { name, ...how });
      // The list of worlds comes by another way, and the editor only opens what is on it.
      for (let i = 0; i < 100 && !host.get().worlds.some((it) => it.file === file); i++) await new Promise((r) => setTimeout(r, 30));
      onOpen(file);
      onClose();
    } catch (e) {
      toast((e as Error).message);
      setBusy(false);
    }
  };
  const tile = (id: string, name: Both, about: Both | null, how: () => { text?: string; from?: string }) => (
    <button key={id} type="button" disabled={busy} onClick={() => void make(name[lang()], how())}>
      <img src={`/begins/${id}.webp`} alt="" />
      <strong>{say(name)}</strong>
      {about ? <span>{say(about)}</span> : null}
    </button>
  );
  return (
    <div className="w-veil" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box}
        className="w-begin"
        role="dialog"
        aria-modal="true"
        aria-label={w.begin.title}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          e.stopPropagation();
        }}
      >
        <header>
          <h2>{w.begin.title}</h2>
          <button type="button" className="tool only" aria-label={w.begin.close} onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        <h3>{w.begin.empty}</h3>
        <div className="w-tiles">{EMPTY.map((it) => tile(it.id, it.name, null, () => ({ text: emptyOf(it.recipe) })))}</div>
        <h3>{w.begin.ready}</h3>
        <div className="w-tiles">{ready.map((it) => tile(it.id, plain(it.title), it.about, () => ({ from: it.id })))}</div>
      </div>
    </div>
  );
}
