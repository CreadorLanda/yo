import { phones } from '../phones/all.ts';
import { faceOf } from '../phones/people.ts';
import type { Phone } from '../phones/phone.ts';
import { use } from '../store.ts';
import { ui } from '../ui.ts';

/** The phone that a panel is about: the one that is picked or, without one, the first. */
export function useOne(): Phone | undefined {
  const { list } = use(phones, (p) => p);
  const picked = use(ui, (u) => u.picked);
  return list.find((p) => p.id === picked) ?? list[0];
}

/** Whose. It is the same choice as touching a name under a phone. */
export function Who() {
  const { list } = use(phones, (p) => p);
  const one = useOne();
  if (list.length < 2) return null;
  return (
    <div className="whose" role="radiogroup">
      {list.map((p) => (
        <button key={p.id} type="button" role="radio" aria-checked={p === one} onClick={() => ui.set({ picked: p.id })}>
          <img src={faceOf(p.id)} alt="" />
          {p.name}
        </button>
      ))}
    </div>
  );
}
