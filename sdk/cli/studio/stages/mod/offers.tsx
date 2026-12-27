import type { Offers } from '@/data/mods/host';
import { memo } from 'react';
import { PERMISSIONS, readPermissions } from '@/data/creations/permissions';
import type { IconName } from '../../drawn.ts';
import { host } from '../../host.ts';
import { Icon } from '../../icon.tsx';
import { Empty } from '../../panel/console.tsx';
import { useOne, Who } from '../../panel/who.tsx';
import { faceOf, NAMES, playerId } from '../../phones/people.ts';
import { use } from '../../store.ts';
import { ui } from '../../ui.ts';
import { useWords } from '../../words/index.ts';
import { useEffect, useState } from 'react';
import { talk, type ModPhone } from './mod-phone.ts';

/** What the mod offers, ready to be used without having to be looked for; what the chat shares; and what the person said that it may do. */
export function Offered() {
  const one = useOne() as ModPhone | undefined;
  return (
    <div className="scroll offered">
      <Who />
      {one ? <All key={one.id} phone={one} /> : null}
    </div>
  );
}

type Row = { key: string; icon: IconName; name: string; what: string; use?: () => void };
function rowsOf(
  { commands, buttons, screens, types, actions, words, transforms }: Offers,
  phone: ModPhone,
  w: ReturnType<typeof useWords>,
  lang: 'pt' | 'en',
): Row[] {
  const { offers: o } = w.mod;
  return [
    ...commands.map((c): Row => ({
      key: `/${c.id}`,
      icon: 'console',
      name: `/${c.id}`,
      what: c.about?.[lang] ?? o.command,
      use: () => phone.command(c.id),
    })),
    ...buttons.map((b): Row => ({ key: `b ${b.id}`, icon: 'add', name: b.label?.[lang] ?? b.id, what: o.button, use: () => phone.press(b.id) })),
    ...screens.map((s): Row => ({ key: `s ${s.id}`, icon: 'phone', name: s.title[lang], what: o.screen, use: () => phone.screenOfMod(s.id) })),
    ...types.map((t): Row => ({ key: `t ${t}`, icon: 'chat', name: t, what: o.type })),
    ...actions.map((a): Row => ({ key: `a ${a.id}`, icon: 'hand', name: a.label[lang], what: o.action })),
    ...words.map((x, i): Row => ({ key: `w ${i}`, icon: 'sparkles', name: x.words.slice(0, 6).join(', '), what: o.words(x.effect.name) })),
    ...(transforms ? [{ key: 'compose', icon: 'write' as const, name: o.compose, what: o.composeMore }] : []),
  ];
}

function All({ phone }: { phone: ModPhone }) {
  const w = useWords();
  const lang = use(ui, (u) => u.lang);
  const { all } = use(phone.offers, (o) => o);
  const { painted } = use(phone.now, (n) => n);
  const rows = rowsOf(all, phone, w, lang);
  return (
    <>
      <section>
        {rows.length ? (
          <ul className="offers">
            {rows.map((r) => (
              <li key={r.key}>
                <Icon name={r.icon} size={18} />
                <p>
                  <strong>{r.name}</strong>
                  {r.what}
                </p>
                {r.use ? (
                  <button type="button" className="tool" onClick={r.use} aria-label={`${w.mod.use} ${r.name}`}>
                    {w.mod.use}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <Empty title={painted ? w.mod.none : w.mod.starts} more={painted ? w.mod.noneMore : undefined} />
        )}
      </section>
      <Shared />
      <Allowed phone={phone} />
    </>
  );
}

const SHOWN = 40;
/** What was done to what the whole chat shares, in the order that every phone has it. */
function Shared() {
  const w = useWords();
  const { list } = use(talk.shared, (s) => s);
  const creation = use(host, (h) => String(h.manifest?.id ?? ''));
  const [who, setWho] = useState<ReadonlyMap<string, number>>(new Map());
  useEffect(() => {
    void Promise.all(NAMES.map(async (_, i) => [await playerId(creation, `phone ${i + 1}`), i + 1] as const)).then((all) => setWho(new Map(all)));
  }, [creation]);
  if (!list.length) return null;
  return (
    <section>
      <header>
        <h3>{w.mod.shared}</h3>
        <span>{list.length}</span>
      </header>
      <ol className="words">
        {list
          .slice(-SHOWN)
          .reverse()
          .map((it) => (
            <li key={it.seq}>
              {who.get(it.by) ? <img src={faceOf(who.get(it.by)!)} alt={NAMES[who.get(it.by)! - 1]} /> : null}
              <code>
                {it.n}.{it.a}({JSON.stringify(it.x).slice(1, -1).slice(0, 200)})
              </code>
              <small>{it.seq}</small>
            </li>
          ))}
      </ol>
    </section>
  );
}

const Allowed = memo(function Allowed({ phone }: { phone: ModPhone }) {
  const w = useWords();
  const lang = use(ui, (u) => u.lang);
  const { manifest, formats } = use(host, (h) => h);
  const { all } = use(phone.allowed, (a) => a);
  const asks = readPermissions(manifest?.permissions, 'mod').filter((p) => !['told', 'touch', 'each'].includes(PERMISSIONS[p].when));
  if (!asks.length) return null;
  return (
    <section>
      <header>
        <h3>{w.mod.allowed}</h3>
        <button type="button" className="tool" disabled={!Object.keys(all).length} onClick={() => phone.allows({})}>
          {w.mod.askAgain}
        </button>
      </header>
      <ul className="allowed">
        {asks.map((p) => (
          <li key={p}>
            <label>
              <span>
                {formats?.permissions.find((it) => it.name === p)?.means[lang] ?? p}
                <small>{p in all ? (all[p] ? w.mod.yes : w.mod.no) : w.mod.willAsk}</small>
              </span>
              <input type="checkbox" role="switch" checked={all[p] === true} onChange={(e) => phone.allows({ ...all, [p]: e.target.checked })} />
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
});
