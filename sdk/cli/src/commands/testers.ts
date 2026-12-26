import { Refused } from '../api.ts';
import { listOf, objectOf } from '../creations.ts';
import { EXIT, Fail } from '../fail.ts';
import { columns } from '../out.ts';
import type { Run } from '../run.ts';
import { agoOf, dayOf, longOf } from '../when.ts';
import { connect, creationOf, speaking } from './with-account.ts';

export type Tester = {
  userId: string;
  username: string;
  name: string;
  state: 'invited' | 'in';
  release: string;
  opened: number;
  seconds: number;
  fps: number | null;
  device: string;
  seenAt: string | null;
};
export const readTesters = (raw: unknown): Tester[] =>
  listOf(raw, 'testers').map((t) => ({
    ...{
      userId: String(t.user_id ?? ''),
      username: String(t.username ?? ''),
      name: String(t.name ?? ''),
      state: t.state === 'in' ? 'in' : 'invited',
    },
    ...{
      release: String(t.release ?? ''),
      opened: Number(t.opened) || 0,
      seconds: Number(t.seconds) || 0,
      fps: typeof t.fps === 'number' ? Math.round(t.fps) : null,
    },
    ...{ device: String(t.device ?? ''), seenAt: typeof (t.last_seen_at ?? t.seen_at) === 'string' ? String(t.last_seen_at ?? t.seen_at) : null },
  }));

const nameOf = (raw: string): string => raw.trim().replace(/^@/, '');
/** Whoever has no username in Zwo is known by the beginning of their id. */
const handleOf = (t: Tester): string => (t.username ? `@${t.username}` : t.userId.slice(0, SHORT));
const SHORT = 8;

const plain = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
/** Who that is among them: by username, by id or its beginning, or by the name they show, which more than one may have. */
export function findTesters(all: readonly Tester[], who: string): Tester[] {
  const said = plain(nameOf(who));
  if (!said) return [];
  const by = (is: (t: Tester) => boolean) => all.filter(is);
  return (
    [
      by((t) => plain(t.username) === said),
      by((t) => t.userId.toLowerCase() === said || (said.length >= SHORT && t.userId.toLowerCase().startsWith(said))),
      by((t) => plain(t.name) === said),
    ].find((some) => some.length) ?? []
  );
}

/** Who tries it before the others: the list, and inviting and taking out. */
export async function testers(run: Run): Promise<number> {
  const { out, w, args, flags, lang, me } = run;
  const { ink } = out;
  const { api, base } = connect(run);
  const id = creationOf(run, flags.id);
  const at = `/creators/creations/${encodeURIComponent(id)}`;
  const [what, who] = args;
  const list = async () => {
    try {
      return readTesters(await api.get(`${at}/testers`));
    } catch (e) {
      // Until something is sent there is no creation, and nobody can be asked to try it.
      if (e instanceof Refused && e.status === 404)
        throw new Fail('not_sent', w.status.noneYet, { why: w.testers.noVersion, next: 'zwo beta', code: EXIT.server });
      throw e;
    }
  };

  if (!what) {
    const all = await speaking(run, base, list);
    out.answer({ ok: true, items: all });
    if (!all.length) out.say(`\n  ${w.testers.none}  ${ink.violet(`${me} testers link`)}\n`);
    else {
      out.say();
      const rows = all.map((t) => [
        `${ink.gold(t.state === 'in' ? '◆' : '◇')} ${t.name}`,
        ink.soft(handleOf(t)),
        t.state === 'in' && t.release ? w.testers.in(t.release) : ink.soft(w.testers.invited),
        t.opened
          ? [
              w.testers.opened(t.opened, longOf(t.seconds)),
              t.fps !== null ? w.testers.fps(t.fps) : '',
              t.device,
              t.seenAt ? agoOf(t.seenAt, w, lang) : '',
            ]
              .filter(Boolean)
              .join(', ')
          : '',
      ]);
      for (const line of columns(rows)) out.say(`  ${line}`);
      out.say();
    }
    return EXIT.ok;
  }

  if (what === 'link') {
    const { uses, days } = flags as { uses?: number; days?: number };
    const isBetween = (v: number | undefined, most: number) => v === undefined || (Number.isInteger(v) && v >= 1 && v <= most);
    if (!isBetween(uses, 100) || !isBetween(days, 90)) throw new Fail('limits', w.testers.limits, { code: EXIT.misuse });
    await speaking(run, base, list);
    const it = objectOf(await speaking(run, base, () => api.post(`${at}/invites`, { ...(uses ? { uses } : {}), ...(days ? { days } : {}) })));
    out.answer({ ok: true, link: it.link, code: it.code, uses: it.uses, expires_at: it.expires_at });
    out.say(`\n  ${w.testers.link(Number(it.uses) || 1, dayOf(String(it.expires_at), lang))}\n\n  ${ink.violet(String(it.link))}\n`);
    return EXIT.ok;
  }

  if (what !== 'add' && what !== 'remove')
    throw new Fail('testers', w.args.unknown(`testers ${what}`), { why: w.testers.sub, next: 'zwo help testers', code: EXIT.misuse });
  if (!who) throw new Fail('who', w.testers.who, { next: `zwo testers ${what} yara`, code: EXIT.misuse });
  const name = nameOf(who);
  const all = await speaking(run, base, list);
  if (what === 'add') {
    await speaking(run, base, async () => {
      try {
        await api.post(`${at}/testers`, { username: name });
      } catch (e) {
        if (e instanceof Refused && e.status === 404) throw new Fail('no_one', w.testers.noOne(name), { why: w.testers.noOneWhy });
        throw e;
      }
    });
    out.answer({ ok: true, invited: name });
    out.say(`\n  ${ink.gold('◇')} ${w.testers.added(`@${name}`)}\n`);
    return EXIT.ok;
  }
  const [it, ...more] = findTesters(all, who);
  if (!it) throw new Fail('not_there', w.testers.notThere(who.trim()), { next: 'zwo testers' });
  if (more.length)
    throw new Fail('many', w.testers.many(it.name), {
      why: [it, ...more].map((t) => `${t.name}  ${handleOf(t)}`).join('\n'),
      next: `zwo testers remove ${it.username || it.userId.slice(0, SHORT)}`,
      code: EXIT.misuse,
    });
  await speaking(run, base, () => api.ask('DELETE', `${at}/testers/${it.userId}`));
  out.answer({ ok: true, removed: it.username || it.userId });
  out.say(`\n  ${w.testers.removed(it.username ? `@${it.username}` : it.name)}\n`);
  return EXIT.ok;
}
