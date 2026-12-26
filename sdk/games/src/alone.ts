// What answers on a page by itself, in the place of the app. A game can be made with a file and a browser, and nothing
// in it has to change when it goes into Zwo.
import { hint, manifest } from './hint';
import type { FromGame, Hello, StandIn } from './line';
import type { Op } from './ops';
import { tabs } from './tabs';

/** What each game keeps, apart from the others at the same address. */
const place = (what: string) => `zwo ${location.pathname.replace(/[^/]*$/, '')}${what}`;

function read<T>(what: string): Record<string, T> {
  try {
    return (JSON.parse(localStorage.getItem(place(what)) ?? '{}') as Record<string, T>) ?? {};
  } catch {
    // A closed frame has nowhere to keep it.
    return {};
  }
}
function write(what: string, all: object): void {
  try {
    localStorage.setItem(place(what), JSON.stringify(all));
  } catch {
    hint('This page has nowhere to keep things. In the app, zwo.storage is there next time.');
  }
}

/**
 * Who is here, by the address of the page and by the computer. The address dresses the game, to see it as others will:
 * `?theme=dark&color=FF7A59&lang=en&top=48&bottom=20&letters=1.6&calm&name=Yara&look=1.s2h7t8.D9553F.F1E7D2`.
 */
function pageHello(): Hello {
  const q = new URLSearchParams(location.search);
  const prefers = (what: string) => matchMedia(`(prefers-${what})`).matches;
  const dark = q.has('theme') ? q.get('theme') === 'dark' : prefers('color-scheme: dark');
  return {
    theme: { dark, main: `#${q.get('color') ?? (dark ? '9680FF' : '5B3DF5')}` },
    insets: ['top', 'right', 'bottom', 'left'].map((side) => Number(q.get(side))),
    name: q.get('name') || 'Player',
    lang: q.get('lang') ?? navigator.language,
    calm: q.has('calm') || prefers('reduced-motion: reduce'),
    letters: Number(q.get('letters')) || 1,
    caps: ['player', 'share', 'invite', 'score', 'join'],
    store: read(''),
  };
}

export const standIn: StandIn = (hear) => {
  const hello = pageHello();
  const { name } = hello;
  const look = new URLSearchParams(location.search).get('look') ?? undefined;
  const store = read('');
  const bests = read<number>(' best');
  let room: ReturnType<typeof tabs> | undefined;

  document.addEventListener('visibilitychange', () => hear({ say: document.hidden ? 'pause' : 'resume' }));
  // The browser can pretend to be in the other scheme, and the computer may change it.
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () =>
    hear({ say: 'theme', hello: { theme: pageHello().theme } }),
  );

  type Ask = { [field: string]: unknown; id: number; what: string; board?: string; score?: number };
  const answers: { [what: string]: (m: Ask) => unknown } = {
    player: () => ({ id: 'alone', name, look }),
    share({ card }) {
      console.info('[zwo] In the app, the person is asked whether to send this card to the chat:', card);
      return true;
    },
    invite() {
      hint(
        'In the app, the person is asked who to invite. Here, open this page in another tab, with the same ?room= in its address.',
      );
      return true;
    },
    async score({ board = '', score = 0 }) {
      const all = (await manifest())?.leaderboards;
      const less = all?.find(({ id }) => id === board || !board)?.order === 'asc';
      const best = Math[less ? 'min' : 'max'](score, bests[board] ?? score);
      bests[board] = best;
      write(' best', bests);
      return { best, rank: 1 };
    },
    scores: ({ board = '' }) => (board in bests ? [{ rank: 1, name, score: bests[board], me: true }] : []),
    async join() {
      room ??= tabs(new URLSearchParams(location.search).get('room'), { name, look }, (events) => hear({ room: events }));
      await room.joined;
      return true;
    },
    leave() {
      room?.leave();
      room = undefined;
    },
  };

  const say = (m: FromGame) => {
    if (m.type === 'ask') {
      const { id } = m as unknown as Ask;
      // Never at once: in the app no answer comes before the end of the line that asked.
      void Promise.resolve(m as unknown as Ask)
        .then((it) => answers[it.what]?.(it))
        .then((value) => hear({ id, value }));
    } else if (m.type === 'store') {
      const { key, value } = m as unknown as { key: string; value: unknown };
      store[key] = value;
      write('', store);
    } else if (m.type === 'room') room?.do(m.do as Op[]);
    else if (m.type === 'exit') console.info('[zwo] In the app, the game closes here.');
  };
  return { hello, say };
};
