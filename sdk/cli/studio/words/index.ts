import type { Lang } from '../../src/types.ts';
import { ui } from '../ui.ts';
import { use } from '../store.ts';
import { en } from './en.ts';
import { pt } from './pt.ts';

export type Words = typeof pt;
export const wordsOf = (lang: Lang): Words => (lang === 'pt' ? pt : en);
/** What the Studio says, in the language it is in now. The phones have their own. */
export const useWords = (): Words => wordsOf(use(ui, (u) => u.lang));
export const words = (): Words => wordsOf(ui.get().lang);
