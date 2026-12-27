import type { CSSProperties } from 'react';
import { ACTIONS, actionOf, can, fall, leaveOrEnter, LETTERS, MOST_PHONES, ring, SLOWS, watchOrPlay } from './actions.ts';
import type { IconName } from './drawn.ts';
import { hands } from './host.ts';
import { Icon } from './icon.tsx';
import { MenuButton, type Item } from './menu.tsx';
import { change, phones, setCount, toggle } from './phones/all.ts';
import { DEVICE_IDS, DEVICES } from './phones/devices.ts';
import { NET_IDS } from './phones/net.ts';
import type { Set } from './phones/phone.ts';
import { lookOf, THEMES } from './phones/themes.ts';
import { store, use } from './store.ts';
import { ui } from './ui.ts';
import { useWords } from './words/index.ts';

const nothing = store<Partial<Set>>({});
const nobody = store<{ open?: boolean; watches?: boolean; call?: unknown }>({});
const DEVICE_ICONS: Record<string, IconName> = { small: 'phone', common: 'phone', iphone: 'phone', tablet: 'tablet' };

/** A theme as a drop of its two colours: what the app is painted with, on its ground. */
export function Drop({ theme, dark }: { theme: string; dark: boolean }) {
  const { colors } = lookOf(theme, dark);
  return <i className="drop" style={{ '--one': colors.primary, '--two': colors.background } as CSSProperties} />;
}

/** How the phones are: all of them, or the one that is picked. */
export function Dock() {
  const w = useWords();
  const { list } = use(phones, (p) => p);
  const picked = use(ui, (u) => u.picked);
  const canTouch = use(hands, (h) => h.here);
  const it = list.find((p) => p.id === picked) ?? list[0];
  const s = use(it?.set ?? (nothing as unknown as typeof it.set), (v) => v);
  const now = use(it?.now ?? (nobody as unknown as typeof it.now), (v) => v);
  if (!it) return <footer className="dock" />;
  const keys = (id: string) => actionOf(id).keys;
  const press = (id: string, on?: boolean) => ({
    type: 'button' as const,
    'data-keys': keys(id),
    'aria-pressed': on,
    onClick: () => ACTIONS.find((a) => a.id === id)!.run(),
  });

  const themes = (): Item[] =>
    THEMES.map((t) => ({
      id: t.id,
      name: t.name,
      on: s.theme === t.id,
      mark: <Drop theme={t.id} dark={s.dark} />,
      run: () => change({ theme: t.id }),
    }));
  const devices = (): Item[] =>
    DEVICE_IDS.map((d) => ({
      id: d,
      name: w.devices[d],
      more: `${DEVICES[d].w} × ${DEVICES[d].h}`,
      icon: DEVICE_ICONS[d],
      on: s.device === d,
      run: () => change({ device: d }),
    }));
  const letters = (): Item[] =>
    LETTERS.map((l) => ({
      id: String(l),
      name: w.lettersAre[String(l)],
      on: s.letters === l,
      mark: <b style={{ fontSize: 12 * l, width: 22, textAlign: 'center' }}>Aa</b>,
      run: () => change({ letters: l }),
    }));
  const nets = (): Item[] =>
    NET_IDS.map((n) => ({
      id: n,
      name: w.nets[n],
      more: w.netsMore[n],
      on: s.net === n,
      icon: n === 'none' ? 'offline' : 'network',
      run: () => change({ net: n }),
    }));
  const some = <T,>(yes: boolean, it: T): T[] => (yes ? [it] : []);
  const happens = (): Item[] => [
    ...some<Item>(can('fall'), { id: 'fall', name: w.fall, icon: 'offline', keys: keys('fall'), run: fall }),
    ...some<Item>(can('ring'), { id: 'ring', name: now.call ? w.app.hangUp : w.ring, icon: 'call', keys: keys('ring'), run: ring }),
    ...some<Item>(can('leave'), { id: 'leave', name: now.open ? w.leave : w.enter, icon: 'exit', keys: keys('leave'), run: leaveOrEnter }),
    ...some<Item>(can('watch') && list.length > 1, {
      id: 'watch',
      name: now.watches ? w.play : w.watch,
      icon: 'eye',
      keys: keys('watch'),
      run: watchOrPlay,
    }),
    ...some<Item>(can('reload'), { id: 'reload', name: w.reload, icon: 'refresh', keys: keys('reload'), run: actionOf('reload').run }),
    ...(can('slow') ? SLOWS : []).map((n, i): Item => ({
      id: `slow-${n}`,
      name: w.slows[String(n)],
      line: i === 0,
      icon: 'speed',
      on: s.slow === n,
      off: canTouch || n === 1 ? undefined : w.frames.noHands,
      run: () => change({ slow: n }),
    })),
  ];
  return (
    <footer className="dock" role="toolbar" aria-label={w.settings}>
      <div className="count" role="group" aria-label={w.phones}>
        <button
          className="tool only"
          aria-label={w.dropPhone}
          data-tip={w.dropPhone}
          data-keys="-"
          type="button"
          disabled={list.length <= 1}
          onClick={() => setCount(list.length - 1)}
        >
          <Icon name="remove" />
        </button>
        <output aria-label={w.phones}>{list.length}</output>
        <button
          className="tool only"
          aria-label={w.addPhone}
          data-tip={w.addPhone}
          data-keys="+"
          type="button"
          disabled={list.length >= MOST_PHONES}
          onClick={() => setCount(list.length + 1)}
        >
          <Icon name="add" />
        </button>
      </div>
      {list.length > 1 ? (
        <button
          type="button"
          className={picked ? 'scope one' : 'scope'}
          data-tip={picked ? w.everyone : undefined}
          data-keys="0"
          disabled={!picked}
          onClick={() => ui.set({ picked: null })}
        >
          {picked ? it.name : w.everyone}
          {picked ? <Icon name="close" size={14} /> : null}
        </button>
      ) : null}
      <span className="gap" />
      {can('theme') ? (
        <MenuButton label={w.theme} keys={keys('theme')} items={themes} name="theme" wide={236}>
          <Drop theme={s.theme} dark={s.dark} />
          <span className="value">{THEMES.find((t) => t.id === s.theme)?.name}</span>
        </MenuButton>
      ) : null}
      <button
        className="tool only"
        aria-label={s.dark ? w.dark : w.light}
        data-tip={s.dark ? w.light : w.dark}
        {...press('dark')}
        onClick={() => toggle('dark')}
      >
        <Icon name={s.dark ? 'moon' : 'sun'} />
      </button>
      <MenuButton label={w.size} keys={keys('size')} items={devices} name="size" wide={220}>
        <Icon name={DEVICE_ICONS[s.device]} />
        <span className="value">{w.devices[s.device]}</span>
      </MenuButton>
      <button className="tool only" aria-label={w.turn} data-tip={w.turn} {...press('turn', s.turned)}>
        <Icon name="turned" />
      </button>
      <button className="tool" aria-label={`${w.lang}: ${w.langs[s.lang]}`} data-tip={w.lang} {...press('lang')}>
        <span className="value always">{s.lang.toUpperCase()}</span>
      </button>
      <MenuButton label={w.letters} keys={keys('letters')} items={letters} className={s.letters > 1 ? 'tool only on' : 'tool only'} wide={170}>
        <Icon name="letters" />
      </MenuButton>
      <button className="tool only" aria-label={w.calm} data-tip={w.calm} {...press('calm', s.calm)}>
        <Icon name="calm" />
      </button>
      {now.draws ? (
        <button className="tool only" aria-label={w.character} data-tip={w.character} {...press('character')}>
          <Icon name="person" />
        </button>
      ) : null}
      {can('net') ? (
        <MenuButton label={w.net} keys={keys('net')} items={nets} className={s.net === 'good' ? 'tool' : 'tool on'} name="net" wide={230}>
          <Icon name={s.net === 'none' ? 'offline' : 'network'} />
          <span className="value">{w.nets[s.net]}</span>
        </MenuButton>
      ) : null}
      {happens().length ? (
        <MenuButton label={w.happens} items={happens} className={s.slow > 1 ? 'tool on' : 'tool'} name="happens" wide={268}>
          <Icon name="flash" />
          <span className="value">{w.happens}</span>
        </MenuButton>
      ) : null}
    </footer>
  );
}
