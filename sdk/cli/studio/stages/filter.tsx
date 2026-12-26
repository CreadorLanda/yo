import { actionOf } from '../actions.ts';
import { host } from '../host.ts';
import { Check } from '../panel/check.tsx';
import { Page } from '../panel/page.tsx';
import { coverOf, useFiles } from '../phones/app-parts.tsx';
import { QuietPhone } from '../phones/quiet-phone.ts';
import { use } from '../store.ts';
import { useWords } from '../words/index.ts';
import { noTies, type Stage } from './stage.ts';

/**
 * A filter is drawn by the camera of a phone, and this page has neither: it says
 * where the filter is seen, and what the check says of it as it is saved. When
 * there is an engine for a browser, it is this file that puts it on the screen.
 */
const Inside: Stage['Inside'] = ({ look }) => {
  const w = useWords();
  const manifest = use(host, (h) => h.manifest);
  const cover = coverOf(manifest, useFiles(), look);
  return (
    <div className="filter-where">
      {cover ? <img src={cover} alt="" /> : null}
      <p>{w.filter.where}</p>
      <button type="button" className="a-button" onClick={() => actionOf('device').run()}>
        {w.onPhone}
      </button>
    </div>
  );
};

export const filter: Stage = {
  phone: (id, set, box = {}, start) => new QuietPhone(id, set, box, start),
  Inside,
  ties: noTies,
  tabs: [
    { id: 'check', name: (w) => w.tabs.check, icon: 'shield', Inside: Check },
    { id: 'page', name: (w) => w.tabs.page, icon: 'image', Inside: Page },
  ],
  first: () => 1,
  can: ['theme'],
};
