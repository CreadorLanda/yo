import { useEffect, useState, type ComponentType } from 'react';
import { use } from './store.ts';
import { ui } from './ui.ts';
import { useWords } from './words/index.ts';

/** From this wide on the phones are beside the world, and are seen while it is made. */
const BOTH = '(min-width: 1500px)';
/** three.js, the kit and the editor come only to whoever goes in: a mod or a theme never asks for them. */
const editor = '/world.js';
let made: Promise<{ default: ComponentType }> | null = null;

/** The place where a world is made, once somebody has been there. From then on it stays as it was left. */
export function WorldPlace() {
  const w = useWords();
  const here = use(ui, (u) => u.place === 'world');
  const [World, setWorld] = useState<ComponentType | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!here || World) return;
    const style = document.createElement('link');
    Object.assign(style, { rel: 'stylesheet', href: '/world.css' });
    if (!document.querySelector('link[href="/world.css"]')) document.head.append(style);
    made ??= import(editor) as Promise<{ default: ComponentType }>;
    made.then((it) => setWorld(() => it.default)).catch(() => setFailed(true));
  }, [here, World]);
  // Behind the world the phones rest, and what the computer has goes to what is being made.
  useEffect(() => {
    const wide = matchMedia(BOTH);
    const see = () => ui.set({ table: !here || wide.matches });
    see();
    wide.addEventListener('change', see);
    return () => wide.removeEventListener('change', see);
  }, [here]);
  return (
    <div className="place-of-world" hidden={!here}>
      {World ? <World /> : <p className="opens">{failed ? w.gone : w.worldOpens}</p>}
    </div>
  );
}
