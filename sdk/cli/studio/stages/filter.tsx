import { Check } from '../panel/check.tsx';
import { Page } from '../panel/page.tsx';
import { use } from '../store.ts';
import { useWords } from '../words/index.ts';
import { noTies, type Stage } from './stage.ts';
import { FilterPhone } from './filter/filter-phone.ts';
import { FilterScreen } from './filter/screen.tsx';
import { Sliders } from './filter/sliders.tsx';

const Inside: Stage['Inside'] = ({ phone }) => <FilterScreen phone={phone as FilterPhone} />;

const Says: NonNullable<Stage['Says']> = ({ phone }) => {
  const w = useWords();
  return <>{w.filter.sees[use((phone as FilterPhone).shows, (s) => s.at)]}</>;
};

/** The camera of the app, drawn by the engine that the app itself has for a browser. */
export const filter: Stage = {
  phone: (id, set, box = {}, start) => new FilterPhone(id, set, box, start),
  Inside,
  Says,
  ties: noTies,
  tabs: [
    { id: 'controls', name: (w) => w.tabs.controls, icon: 'options', Inside: Sliders },
    { id: 'check', name: (w) => w.tabs.check, icon: 'shield', Inside: Check },
    { id: 'page', name: (w) => w.tabs.page, icon: 'image', Inside: Page },
  ],
  // A face, and a sky: what is good to one may not be to the other.
  first: () => (innerWidth < 1600 ? 2 : 3),
  can: [],
};
