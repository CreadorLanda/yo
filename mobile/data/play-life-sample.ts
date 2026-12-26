import type { LifeCar, LifeCard, LifeSquare, LifeView } from '@/data/api/play';

/** A road and a turn of Kota for the gallery of games and the tests: no server there to send one. */

function road(): LifeSquare[] {
  const out: LifeSquare[] = [];
  const row = (x: number, dx: number, y: number, kinds: string): [number, number] => {
    const first = out.length;
    kinds.split(' ').forEach((kind, i, all) => out.push({ kind, x: x + dx * i, y, ...(i < all.length - 1 ? { to: [first + i + 1] } : {}) }));
    return [first, out.length - 1];
  };
  const join = (from: number, ...to: number[]) => void (out[from].to = to);
  const start = row(0, 1, 0.5, 'start');
  const study = row(1, 1, 0, 'event gift event event gift event');
  const work = row(1, 1, 1, 'event pay event raise pay event');
  const degree = row(7, 1, 0.5, 'degree');
  const young = row(7, -1, 2, 'pay event raise marry event pay baby event');
  const fork = row(0, 1, 3.5, 'fork');
  const family = row(1, 1, 3, 'baby event pay twins event baby');
  const career = row(1, 1, 4, 'raise event pay raise event raise');
  const house = row(7, 1, 3.5, 'house');
  const settled = row(7, -1, 5, 'pay event raise event baby pay tax event');
  const late = row(0, 1, 6, 'event pay gift event event pay event end');
  join(start[1], study[0], work[0]);
  for (const lane of [study, work]) join(lane[1], degree[0]);
  join(degree[1], young[0]);
  join(young[1], fork[0]);
  join(fork[1], family[0], career[0]);
  for (const lane of [family, career]) join(lane[1], house[0]);
  join(house[1], settled[0]);
  join(settled[1], late[0]);
  return out;
}

const car = (user_id: string, side: number, more: Partial<LifeCar>): LifeCar => ({
  user_id, side, at: 0, money: 100, debt: 0, career: '', salary: 0, married: false, kids: 0, house: '', ...more,
});

const CHOICES: Partial<Record<LifeView['ask'], LifeCard[]>> = {
  path: [{ id: 'study', n: -150 }, { id: 'work', n: 0 }],
  career: [{ id: 'architecture', n: 95 }, { id: 'engineering', n: 110 }],
  marry: [{ id: 'yes', n: -50 }, { id: 'no', n: 60 }],
  lane: [{ id: 'family', n: 0 }, { id: 'career', n: 0 }],
  house: [{ id: 'yard', n: -160 }, { id: 'villa', n: -240 }, { id: 'rent', n: -10 }],
};

export function lifeSample(ids: readonly string[], over = false, ask: LifeView['ask'] = ''): LifeView {
  const cars: Partial<LifeCar>[] = [
    { at: 26, money: 215, debt: 50, career: 'software', salary: 115, married: true, kids: 2, house: '' },
    { at: 38, money: 140, career: 'workshop', salary: 65, kids: 1, house: 'rent' },
    { at: 26, money: 95, career: 'music', salary: 60, married: true, house: '' },
    { at: 12, money: 160, career: 'market', salary: 50 },
    { at: 3, money: 30, debt: 50 },
    { at: 45, money: 320, career: 'medicine', salary: 135, married: true, kids: 4, house: 'villa' },
  ];
  return {
    players: [...ids],
    road: road(),
    cars: ids.map((id, i) => {
      const c = car(id, i, cars[i]);
      const kin = c.kids + (c.married ? 1 : 0);
      return over ? { ...c, at: 51, house: 'flat', sale: 130, retired: i + 1, total: c.money + 130 + kin * 40 - c.debt } : c;
    }),
    ask,
    options: CHOICES[ask] ?? [],
    can_spin: !over && !ask,
    can_repay: !over && !ask,
    event: { seq: 9, kind: 'turn', by: ids[1], roll: 3, path: [35, 36, 37, 38], notes: [{ kind: 'pay', n: 55 }, { kind: 'raise', n: 15 }] },
  };
}
