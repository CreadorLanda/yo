import type { CSSProperties } from 'react';
import { Check } from '../panel/check.tsx';
import { Console } from '../panel/console.tsx';
import { Kept } from '../panel/kept.tsx';
import { Page } from '../panel/page.tsx';
import { useMount } from '../phones/phone-view.tsx';
import { use } from '../store.ts';
import { Going } from '../ways.tsx';
import { Effort } from './mod/effort.tsx';
import { ModPhone, talk } from './mod/mod-phone.ts';
import { Offered } from './mod/offers.tsx';
import type { Stage } from './stage.ts';

/** A chat with the mod in it. The page under the bar of the phone is all of the screen, drawn with the pieces of the app. */
const Inside: Stage['Inside'] = ({ phone, look }) => {
  const { painted } = use(phone.now, (n) => n);
  use(phone.set, (s) => s.device + s.turned);
  const { screen } = phone;
  const page = useMount(phone, true);
  const [top] = screen.safe;
  return (
    <>
      <div className="phone-bar" style={{ height: top, background: look.colors.surface }} />
      <div ref={page} className="game" style={{ top, '--h': `${screen.h - top}px` } as CSSProperties} />
      {painted ? null : (
        <div className="mod-opens" style={{ background: look.colors.background }}>
          <Going />
        </div>
      )}
    </>
  );
};

export const mod: Stage = {
  phone: (...given) => new ModPhone(...given),
  Inside,
  ties: talk,
  tabs: [
    { id: 'console', name: (w) => w.tabs.console, icon: 'console', Inside: Console },
    { id: 'frames', name: (w) => w.mod.effort, icon: 'speed', Inside: Effort },
    { id: 'room', name: (w) => w.mod.tab, icon: 'package', Inside: Offered },
    { id: 'kept', name: (w) => w.tabs.kept, icon: 'kept', Inside: Kept },
    { id: 'page', name: (w) => w.tabs.page, icon: 'image', Inside: Page },
    { id: 'check', name: (w) => w.tabs.check, icon: 'shield', Inside: Check },
  ],
  // What a mod sends has to be seen from the other side.
  first: () => 2,
  can: ['theme', 'net', 'slow', 'fall', 'reload'],
  touch: false,
};
