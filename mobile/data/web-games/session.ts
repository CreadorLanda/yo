import type { PlayPerson, WebTable } from '@/data/api/play';
import { isHouse } from '@/data/creations/model';
import { utf8Decode, utf8Encode } from '@/data/crypto/encoding';
import { personIn } from '@/data/mods/ids';
import { firstName } from '@/data/play-model';
import type { Line, LineEars, Topic } from '@/data/web-games/line';
import { roomCore, type RoomEnd, type RoomEvent, type RoomLook, type RoomPerson } from '@/data/web-games/room';
import { opener, openKey, sealer, type TableKey } from '@/data/web-games/sealed';
import { keyKeeper, readTalk, type KeyTalk } from '@/data/web-games/table-key';
import { NAMELESS, readCard, type Card } from '@/data/web-games/who';

/**
 * One table where a web game is played, on this phone: who is at it, as the server
 * says, who is on the wire, the key, and the room that the game is in (room.ts).
 * Everything outside is given to it: the line, the sessions of messages, time.
 */
export type SessionLook = {
  /** `coming`: on the way in. `fallen`: it is this phone that lost the network. */
  stage: 'coming' | 'in' | 'fallen' | 'over';
  why?: RoomEnd | 'elsewhere';
  /** The users who are there now, this one included. Whoever has a seat and is not here lost the network. */
  here: ReadonlySet<string>;
};

export type Session = {
  /** The table as the server says it is now. */
  update: (table: WebTable) => void;
  /** The game asks to be in the room, now or when there is one. */
  join: () => void;
  /** The game is no longer in it. The person is still at the table. */
  part: () => void;
  do: (ops: unknown) => void;
  /** Something that the game did was lost before it got here. */
  remind: () => void;
  /** Nobody looks at the game: something is over it, or it is not in front. The room goes on without this phone, as when a phone sleeps. */
  sleep: (yes: boolean) => void;
  /** Twenty times a second. */
  tick: () => void;
  look: () => SessionLook;
  /** All of the room as this phone has it, for whoever makes the game. */
  sight: () => RoomLook & { me: RoomPerson };
  /** How this person is shown changed. */
  shown: () => void;
  end: (why: RoomEnd) => void;
};

/** This person before the table has them. */
const NOBODY_YET = (user_id: string) => ({ user_id, name: '', username: '', avatar: '', seat: Infinity }) as PlayPerson;

/** What one phone may send, before anything of it is opened: opening costs. The room counts again what is in it. */
const HEARD = { packets: 60, packetsAtOnce: 700, bytes: 192 * 1024, bytesAtOnce: 2 * 1024 * 1024 };
/** What came before the key did. */
const WAITING = { most: 300, bytes: 2 * 1024 * 1024, ms: 20_000 };
/** Whoever only watches cannot ask for the key. Without it for this long, they come in again and are given it as if new. */
const NO_KEY = 9000;
/** Nobody was heard for this long. They speak every second, so it may be this phone. */
const QUIET = 2500;
const LOOK_AGAIN = 2000;
/** A seat that came while this phone was on its way in: LiveKit is told of it, but may have been told too early. */
const UNHEARD = 1500;

export function tableSession({ table: first, me, opened = false, everybody = false, line: open, sealTo, openFrom, card, picture, tell, changed, reachable, now, random }: {
  table: WebTable;
  /** This user. */
  me: string;
  /** This phone opened the table just now, so there is no key but the one that it makes. */
  opened?: boolean;
  /** In a live whoever watches sees the moves, and the key is no secret. */
  everybody?: boolean;
  line: (ears: LineEars) => Line;
  sealTo: (who: string, text: string) => Promise<string>;
  openFrom: (who: string, box: string) => Promise<string>;
  /** How this person is shown to the game. */
  card: () => Card;
  /** Somebody's picture as a game gets it, from the one that this person may see. */
  picture: (url: string) => Promise<string | undefined>;
  /** What the game hears. */
  tell: (events: readonly RoomEvent[]) => void;
  /** `look` says something else now. */
  changed: () => void;
  /** Whether there is a network at all. */
  reachable: () => Promise<boolean>;
  now?: () => number;
  random?: () => number;
}): Session {
  let table = first;
  const { id: game } = table.web;
  /** In a call or a live, whoever is there watches without a place at the table. */
  const guests = table.origin === 'call' || table.origin === 'live';
  const time = now ?? Date.now;
  const ours = isHouse(game);
  const seatOf = (p: PlayPerson | undefined) => (p && p.seat < table.web.seats ? p.seat : null);
  const mine = () => table.people.find((p) => p.user_id === me);
  /** The others at the table. */
  const others = () => table.people.filter((p) => p.user_id !== me);

  // ── how people are shown ──
  const cards = new Map<string, Card>();
  const pictures = new Map<string, { url: string; is?: string }>();
  const shownAs = (p: PlayPerson): Card => (p.user_id === me ? card() : (cards.get(p.user_id) ?? (ours ? { name: firstName(p) || NAMELESS, picture: true } : { name: NAMELESS, picture: false })));
  const personOf = (p: PlayPerson): RoomPerson => {
    const as = shownAs(p);
    let avatar: string | undefined;
    if (as.picture && p.avatar) {
      const had = pictures.get(p.user_id);
      if (had?.url === p.avatar) avatar = had.is;
      else {
        const it: { url: string; is?: string } = { url: p.avatar };
        pictures.set(p.user_id, it);
        void picture(p.avatar).then((is) => {
          it.is = is;
          if (is) named(p.user_id);
        });
      }
    }
    return { id: personIn(game, p.user_id), name: as.name, ...(avatar ? { avatar } : {}), ...(as.look ? { look: as.look } : {}), seat: seatOf(p) };
  };
  const named = (who: string) => {
    const p = table.people.find((x) => x.user_id === who);
    if (p) core.named(who, personOf(p));
  };

  // ── the room ──
  /** The line carries, and the room was told so. They are apart while there is no key. */
  let lineOpen = false;
  let coreOpen = false;
  let everOpen = false;
  let over: SessionLook['why'];
  let joined = false;
  const core = roomCore({
    me: { who: me, person: personOf(mine() ?? NOBODY_YET(me)) },
    wire: {
      send: (data, { to, fast }) => {
        if (keeper.key) for (const bytes of seals.seal(keeper.key, 'room', data)) line.send('zwo.game', bytes, { to, fast });
      },
      again: () => line.again(),
    },
    tell: (events) => {
      if (joined) tell(events);
    },
    now,
    random,
  });

  // ── who is there ──
  const present = new Set<string>();
  /** Whom the room was told of, and in which seat. */
  const told = new Map<string, number | null>();
  const meet = (p: PlayPerson) => {
    const who = p.user_id;
    const seat = seatOf(p);
    if (present.has(who)) {
      if (guests) core.crowd(who, false);
      core.arrived(who, personOf(p));
      // Only now that the server says that they are at the table.
      keeper.came(who);
      sayCard(who);
    } else if (seat !== null) core.awaited(who, personOf(p));
    else return;
    told.set(who, seat);
  };
  const sync = () => {
    for (const p of others()) {
      const seat = seatOf(p);
      const was = told.get(p.user_id);
      if (was === undefined) meet(p);
      else if (was !== seat) {
        told.set(p.user_id, seat);
        core.seated(p.user_id, seat);
      }
      named(p.user_id);
    }
    for (const who of [...told.keys()]) {
      if (table.people.some((p) => p.user_id === who)) continue;
      told.delete(who);
      cards.delete(who);
      core.left(who, true);
      if (guests && present.has(who)) core.crowd(who, true);
      else {
        keeper.went(who);
        keeper.gone();
      }
    }
    const seat = seatOf(mine());
    if (seat !== mySeat) {
      const watched = mySeat === null;
      mySeat = seat;
      core.seated(me, seat);
      // From now on this phone can say who it is.
      if (watched && seat !== null) sayCard();
    }
  };
  let mySeat = seatOf(mine());

  // ── the key ──
  const say = (talk: KeyTalk, to?: string) => line.send('zwo.key', utf8Encode(JSON.stringify(talk)), to ? { to: [to] } : undefined);
  const seals = sealer({ table: table.id, who: me });
  const opens = opener({ table: table.id });
  let waiting: { who: string; kid: string; bytes: Uint8Array; at: number }[] = [];
  const keeper = everybody
    ? { ...nothingToKeep, key: openKey(table.id), find: (kid: string) => (kid === openKey(table.id).kid ? openKey(table.id) : undefined) }
    : keyKeeper({
        table: table.id,
        me,
        version: () => table.version,
        seat: () => mySeat,
        // Whoever is in a call and not at the table watches it all the same, and is given the key. Elsewhere nobody is who is not at the table.
        others: () =>
          [...present].flatMap((who) => {
            const p = table.people.find((x) => x.user_id === who);
            return p || guests ? [{ who, seat: seatOf(p) }] : [];
          }),
        sealTo,
        openFrom,
        say,
        got: ({ kid }) => {
          const now = waiting.filter((x) => x.kid === kid);
          waiting = waiting.filter((x) => x.kid !== kid);
          begin();
          // Said under a key that did not stay, nobody else can open it.
          if (coreOpen && saidUnder !== keeper.key?.kid) sayCard();
          for (const { who, bytes } of now) hearSealed(who, bytes);
        },
        now: time,
      });

  /** Everything is there: the line, and something to seal with. */
  const begin = () => {
    if (!lineOpen || !keeper.key || coreOpen || over) return;
    coreOpen = everOpen = true;
    heardAt = time();
    core.open();
    sayCard();
    changed();
  };
  const fall = () => {
    if (!coreOpen) return;
    coreOpen = false;
    core.fell();
    changed();
  };

  // ── what is said ──
  let saidUnder: string | undefined;
  const sayCard = (to?: string) => {
    if (mySeat === null || !keeper.key || !lineOpen) return;
    if (!to) saidUnder = keeper.key.kid;
    for (const bytes of seals.seal(keeper.key, 'card', JSON.stringify(card()))) line.send('zwo.game', bytes, to ? { to: [to] } : undefined);
  };
  const budgets = new Map<string, { packets: number; bytes: number; at: number; muted: boolean }>();
  const mayHear = (who: string, size: number): boolean => {
    const t = time();
    const b = budgets.get(who) ?? { packets: HEARD.packetsAtOnce, bytes: HEARD.bytesAtOnce, at: t, muted: false };
    budgets.set(who, b);
    const s = Math.max(0, t - b.at) / 1000;
    b.at = t;
    b.packets = Math.min(HEARD.packetsAtOnce, b.packets + s * HEARD.packets);
    b.bytes = Math.min(HEARD.bytesAtOnce, b.bytes + s * HEARD.bytes);
    // One who shouted is heard again when they have been quiet for a while, and not in between.
    if (b.muted && (b.packets < HEARD.packetsAtOnce / 2 || b.bytes < HEARD.bytesAtOnce / 2)) return false;
    b.packets--;
    b.bytes -= size;
    b.muted = b.packets < 0 || b.bytes < 0;
    return !b.muted;
  };
  const hearSealed = (who: string, bytes: Uint8Array) => {
    const kid = opens.kidOf(bytes);
    if (!kid) return;
    const key: TableKey | undefined = keeper.find(kid);
    if (!key) {
      keeper.strange(who, kid);
      const t = time();
      waiting = waiting.filter((x) => t - x.at < WAITING.ms);
      const size = waiting.reduce((n, x) => n + x.bytes.length, bytes.length);
      if (waiting.length < WAITING.most && size < WAITING.bytes) waiting.push({ who, kid, bytes, at: t });
      return;
    }
    const it = opens.open(who, key, bytes);
    if (!it) return;
    keeper.spoke(who, kid);
    if (it.inside === 'room') {
      if (!asleep) core.hear(who, it.text);
    }
    else {
      const next = readCard(it.text);
      if (!next) return;
      cards.set(who, next);
      named(who);
    }
  };
  const heard = (who: string, topic: Topic, bytes: Uint8Array) => {
    heardAt = time();
    // The network was away for a moment that the line did not notice.
    if (doubted) trust();
    if (over || !mayHear(who, bytes.length)) return;
    if (topic === 'zwo.game') {
      hearSealed(who, bytes);
      return;
    }
    if (bytes.length > 16 * 1024) return;
    let talk: KeyTalk | null = null;
    try {
      talk = readTalk(JSON.parse(utf8Decode(bytes)));
    } catch {
      // Nonsense.
    }
    if (talk) void keeper.hear(who, talk);
  };

  // ── whose network it is ──
  let heardAt = time();
  let lookedAt = -Infinity;
  /** This phone found out by itself that it has no network, before the line did. */
  let doubted = false;
  const trust = () => {
    doubted = false;
    begin();
  };
  const doubt = () => {
    const t = time();
    const quiet = coreOpen && t - heardAt > QUIET && others().some((p) => seatOf(p) !== null && present.has(p.user_id));
    if ((!quiet && !doubted) || t - lookedAt < LOOK_AGAIN) return;
    lookedAt = t;
    const asked = heardAt;
    void reachable().then((yes) => {
      if (over || heardAt !== asked) return;
      if (yes && doubted) trust();
      if (!yes && !doubted) {
        doubted = true;
        fall();
      }
    });
  };

  let openedAt = 0;
  let asleep = false;
  /** How things were when it fell asleep. */
  let slept: SessionLook | null = null;
  /** Since when this phone has a seat and may not send. */
  let muteAt: number | null = null;
  const line = open({
    open() {
      lineOpen = true;
      openedAt = time();
      doubted = false;
      keeper.open();
      begin();
    },
    fell() {
      lineOpen = false;
      fall();
      changed();
    },
    came(who) {
      present.add(who);
      const p = others().find((x) => x.user_id === who);
      if (p) meet(p);
      else if (guests) {
        core.crowd(who, true);
        keeper.came(who);
      }
      changed();
    },
    went(who) {
      present.delete(who);
      keeper.went(who);
      core.left(who);
      core.crowd(who, false);
      changed();
    },
    heard,
    lost(why) {
      finish(why);
    },
  });
  const finish = (why: RoomEnd | 'elsewhere') => {
    if (over) return;
    over = why;
    core.close(why === 'elsewhere' ? 'removed' : why);
    line.close();
    changed();
  };
  if (opened && !everybody) keeper.begin();
  sync();

  let was = '';
  return {
    update(next) {
      if (next.id !== table.id || next.version < table.version || over) return;
      table = next;
      sync();
      changed();
    },
    join() {
      joined = true;
      core.remind();
    },
    part() {
      joined = false;
    },
    do(ops) {
      if (joined) core.do(ops);
    },
    remind: () => core.remind(),
    tick() {
      if (over) return;
      if (!asleep) core.tick();
      // Before it is connected a phone cannot know that there is nobody to have the key from.
      if (lineOpen) keeper.tick();
      if (!asleep) doubt();
      if (!lineOpen || mySeat === null || line.maySend()) muteAt = null;
      else if (time() - (muteAt ??= time()) > UNHEARD) {
        muteAt = null;
        line.again();
      }
      if (lineOpen && !keeper.key && mySeat === null && time() - openedAt > NO_KEY && others().some((p) => seatOf(p) !== null && present.has(p.user_id))) {
        openedAt = time();
        line.again();
      }
      if (asleep) return;
      const { stage, people } = core.look();
      const now = `${stage} ${people.map((p) => `${p.who} ${p.here}`).join()}`;
      if (now !== was) {
        was = now;
        changed();
      }
    },
    sleep(yes) {
      if (asleep === yes) return;
      slept = yes ? this.look() : null;
      asleep = yes;
      // Nothing was heard meanwhile, which says nothing of the network.
      heardAt = time();
    },
    look() {
      // While it sleeps it hears nobody, and none of them has fallen for that.
      if (slept && !over) return slept;
      const { stage, people } = core.look();
      return {
        stage: over ? 'over' : !everOpen ? 'coming' : !coreOpen ? 'fallen' : stage,
        ...(over ? { why: over } : {}),
        here: new Set([me, ...people.filter((p) => p.here).map((p) => p.who)]),
      };
    },
    sight: () => ({ ...core.look(), me: personOf(mine() ?? NOBODY_YET(me)) }),
    shown() {
      core.named(me, personOf(mine() ?? NOBODY_YET(me)));
      sayCard();
    },
    end: finish,
  };
}

/** A key that everybody has needs nobody to give it. */
const nothingToKeep = { begin: () => {}, open: () => {}, came: () => {}, went: () => {}, gone: () => {}, strange: () => {}, spoke: () => {}, hear: async () => {}, tick: () => {} };
