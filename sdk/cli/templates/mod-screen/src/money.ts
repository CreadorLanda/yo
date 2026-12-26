import { chat } from '@zwosocial/mod/chat';

export type Cost = { id: number; what: string; cents: number; by: string; name: string };
export type Book = { next: number; costs: Cost[] };

/**
 * What the whole chat shares. Every phone does the same actions in the same order, so
 * they all end with the same thing. Nobody keeps it for you: it goes sealed.
 */
export const book = chat.shared('book', {
  start: { next: 1, costs: [] } as Book,
  do: {
    add(state, by, what: string, cents: number, name: string) {
      // It came from another phone, so it is looked at again here.
      const words = String(what).trim().slice(0, 40);
      if (!words || !Number.isInteger(cents) || cents <= 0 || cents > 100_000_000) return;
      state.costs.unshift({ id: state.next++, what: words, cents, by: by.id, name: String(name).slice(0, 24) });
    },
    remove(state, by, id: number) {
      // Only whoever paid takes it out.
      state.costs = state.costs.filter((c) => c.id !== id || c.by !== by.id);
    },
  },
});

/** What each one is to receive, or to pay when it is less than zero. Those who never paid count too. */
export function balances(costs: readonly Cost[], people: readonly { id: string; name: string }[]): { id: string; name: string; cents: number }[] {
  const all = new Map(people.map((p) => [p.id, { ...p, cents: 0 }]));
  for (const c of costs) if (!all.has(c.by)) all.set(c.by, { id: c.by, name: c.name, cents: 0 });
  const total = costs.reduce((sum, c) => sum + c.cents, 0);
  const each = Math.floor(total / Math.max(1, all.size));
  for (const p of all.values()) p.cents = -each;
  for (const c of costs) all.get(c.by)!.cents += c.cents;
  return [...all.values()].sort((a, b) => b.cents - a.cents);
}

/** `12,50` and `12.5` are the same. Null when it is not an amount. */
export function read(text: string): number | null {
  const m = /^\s*(\d{1,7})(?:[.,](\d{1,2}))?\s*$/.exec(text);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0) : null;
}
export const show = (cents: number): string => `${cents < 0 ? '−' : ''}${Math.floor(Math.abs(cents) / 100)},${String(Math.abs(cents) % 100).padStart(2, '0')}`;
