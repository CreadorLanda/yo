import { useMemo } from 'react';
import { showTab } from '../actions.ts';
import { host } from '../host.ts';
import { Check } from '../panel/check.tsx';
import { Page } from '../panel/page.tsx';
import type { Phone } from '../phones/phone.ts';
import { store, use } from '../store.ts';
import { useWords } from '../words/index.ts';
import type { Stage, Ties } from './stage.ts';
import { Colours } from './theme/colours.tsx';
import { design } from './theme/design.ts';
import { finding, foundAt } from './theme/find.ts';
import { ThemeScreen } from './theme/screens.tsx';
import { Shapes } from './theme/shapes.tsx';
import { ThemePhone } from './theme/theme-phone.ts';
import { wornBy } from './theme/worn.ts';

/** The app in the theme that is being made. */
const Inside: Stage['Inside'] = ({ phone }) => {
  const w = useWords();
  const it = phone as ThemePhone;
  const pack = use(design, (d) => d.pack);
  const looks = use(finding, (f) => f.looks);
  const ready = use(host, (h) => !!h.round && !h.busy);
  const { dark, device, lang, letters, calm } = use(phone.set, (s) => s);
  use(phone.set, (s) => s.turned);
  const shows = use(it.shows, (s) => s.at);
  const worn = useMemo(() => pack && wornBy(pack, dark), [pack, dark]);
  if (!worn)
    return ready ? (
      <div className="t-unread">
        <p>{w.design.unread}</p>
        <button type="button" className="a-button" onClick={() => showTab('check')}>
          {w.design.see}
        </button>
      </div>
    ) : null;
  return (
    <div className={looks ? 'finds' : undefined} onClickCapture={(e) => foundAt(e.target as Element, dark) && e.stopPropagation()}>
      <ThemeScreen worn={worn} shows={shows} screen={phone.screen} android={device !== 'iphone'} lang={lang} calm={calm} letters={letters} go={(at) => it.shows.set({ at })} />
    </div>
  );
};

function Says({ phone }: { phone: Phone }) {
  const w = useWords();
  return <>{w.design.shows[use((phone as ThemePhone).shows, (s) => s.at)]}</>;
}

/** Nothing goes from one of these phones to another. */
const ties: Ties = { now: store<ReturnType<Ties['now']['get']>>({ seated: new Map(), decides: new Set(), turn: 0 }), delay: () => 0, hearWords: () => () => {} };

export const theme: Stage = {
  phone: (id, set, box = {}, start) => new ThemePhone(id, set, box, start),
  Inside,
  Says,
  ties,
  tabs: [
    { id: 'colours', name: (w) => w.design.colours, icon: 'palette', Inside: Colours },
    { id: 'shapes', name: (w) => w.design.shapes, icon: 'options', Inside: Shapes },
    { id: 'page', name: (w) => w.tabs.page, icon: 'image', Inside: Page },
    { id: 'check', name: (w) => w.tabs.check, icon: 'shield', Inside: Check },
  ],
  // A chat by day and by night and, where there is room for them to be large, the list of chats too.
  first: () => (innerWidth < 1600 ? 2 : 4),
  can: [],
  touch: false,
};
