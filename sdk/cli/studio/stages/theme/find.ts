import { store } from '../../store.ts';
import { ui } from '../../ui.ts';

/**
 * Looking for a colour from where it is seen: what is touched on a phone says
 * what it is painted with, and the panel goes there. `n` makes the same thing,
 * found twice, be shown twice.
 */
export const finding = store<{ looks: boolean; found: { keys: readonly string[]; n: number } }>({ looks: false, found: { keys: [], n: 0 } });

/** The side that is being painted: a theme has two, and each has its own colours. */
export const side = store<{ dark: boolean }>({ dark: false });

export const find = (): void => finding.set(({ looks }) => ({ looks: !looks }));

/** Whether that touch was somebody looking, and so was not one for the phone. */
export function foundAt(at: Element, dark: boolean): boolean {
  const { looks, found } = finding.get();
  if (!looks) return false;
  const keys = at.closest('[data-is]')?.getAttribute('data-is')?.split(' ') ?? [];
  finding.set({ looks: false, found: { keys, n: found.n + 1 } });
  side.set({ dark });
  ui.set({ tab: 'colours', panel: true });
  return true;
}
