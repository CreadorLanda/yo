import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { PERMISSIONS, readHosts, readPermissions, sorted, type Permission } from '@/data/creations/permissions';
import { COVER_SHAPE } from '@/data/web-games/model';
import type { Formats, Lang, Manifest } from '../../src/types.ts';
import { bytes } from '../../src/say.ts';
import type { IconName } from '../drawn.ts';
import { host } from '../host.ts';
import { Icon } from '../icon.tsx';
import { coverOf, dressOf, lineOf, nameOf, PlayCard, useFiles } from '../phones/app-parts.tsx';
import { screenOf } from '../phones/devices.ts';
import { lookOf, type Look } from '../phones/themes.ts';
import { design } from '../stages/theme/design.ts';
import { ThemeScreen } from '../stages/theme/screens.tsx';
import { wornBy } from '../stages/theme/worn.ts';
import { use } from '../store.ts';
import { Thread } from '../thread.tsx';
import { useWords, wordsOf, type Words } from '../words/index.ts';
import { openFile } from './console.tsx';
import { useOne } from './who.tsx';

/** The drawings of the app for each permission, by the name that Ionicons gives them. */
const ICONS: Record<string, IconName> = {
  'person-outline': 'person',
  'bookmark-outline': 'kept',
  'paper-plane-outline': 'send',
  'people-outline': 'people',
  'trophy-outline': 'trophy',
  'globe-outline': 'globe',
  'chatbubbles-outline': 'chats',
  'send-outline': 'message',
  'hand-left-outline': 'hand',
  'create-outline': 'write',
  'sparkles-outline': 'sparkles',
  'albums-outline': 'albums',
  'camera-outline': 'camera',
  'mic-outline': 'mic',
  'location-outline': 'location',
};

type Shown = { m: Manifest; look: Look; lang: Lang; app: Words['app'] };
const both = (v: unknown, lang: Lang): string => {
  const it = v as { pt?: unknown; en?: unknown } | null | undefined;
  return typeof it?.[lang] === 'string' ? (it[lang] as string) : '';
};

/** How people will meet it: in the gallery, in a chat, and the first time that they open it. */
export function Page() {
  const w = useWords();
  const { manifest, project } = use(host, (h) => h);
  const one = useOne();
  const { theme, lang } = use(one!.set, (s) => s);
  if (!manifest) return null;
  const given = { m: manifest, lang, app: wordsOf(lang).app };
  const [light, dark] = [lookOf(theme, false), lookOf(theme, true)];
  const pair = (of: (s: Shown) => ReactNode) => (
    <div className="pair">
      {[light, dark].map((look) => (
        <div key={String(look.dark)} className="mini" style={{ ...dressOf(look), background: look.table.page } as CSSProperties}>
          {of({ ...given, look })}
        </div>
      ))}
    </div>
  );
  return (
    <div className="scroll page">
      <section>
        <h3>{w.page.gallery}</h3>
        {pair((s) => (
          <Whole {...s} />
        ))}
      </section>
      {project.kind === 'game' ? (
        <section>
          <h3>{w.page.chat}</h3>
          {pair(({ look, app }) => (
            <div className="mini-chat">
              <PlayCard look={look} w={236} label={app.play} lang={lang} />
            </div>
          ))}
        </section>
      ) : null}
      <section>
        <h3>{w.page.first}</h3>
        {pair((s) => (
          <First {...s} />
        ))}
      </section>
      <p className="page-from">
        {w.page.from}{' '}
        <button type="button" className="place" onClick={() => void openFile(project.manifest, 1)}>
          {project.manifest}
        </button>
      </p>
    </div>
  );
}

/** A game is played, and the others stay on the phone. */
const useGo = (app: Words['app']): string => (use(host, (h) => h.project.kind) === 'game' ? app.play : app.install);
const hidden = (e: React.SyntheticEvent<HTMLImageElement>) => (e.currentTarget.style.visibility = 'hidden');

const SCENE = { w: 360, h: 330 };
/**
 * How it shows itself, as in mobile/components/gallery/scene.tsx: a game by its
 * cover, a theme as a chat that wears it, and a mod by what it puts in a chat.
 */
function Scene({ m, look, lang }: { m: Manifest; look: Look; lang: Lang }) {
  const files = useFiles();
  const kind = use(host, (h) => h.project.kind);
  const pack = use(design, (d) => d.pack);
  const line = useMemo(() => lineOf(m), [m]);
  const worn = useMemo(() => pack && wornBy(pack, look.dark), [pack, look]);
  const { w, h } = SCENE;
  if (kind === 'theme' && worn)
    return (
      <ThemeScreen
        worn={worn}
        shows="chat"
        screen={{ ...screenOf('small', false), w, h, safe: [0, 0, 0, 0] }}
        android
        lang={lang}
        calm
        letters={1}
        go={() => {}}
      />
    );
  if (kind === 'game') {
    const src = coverOf(m, files, look);
    const tall = w / COVER_SHAPE;
    return (
      <div style={{ position: 'absolute', left: 0, top: -tall * 0.24, width: w, height: tall }}>
        {src ? <img src={src} alt="" onError={hidden} /> : null}
        <Thread line={line} w={w} h={tall} />
      </div>
    );
  }
  const icon = typeof m.icon === 'string' ? <img className="g-icon" src={files + m.icon} alt="" onError={hidden} /> : null;
  const [first] = [m.cover, ...(Array.isArray(m.screens) ? m.screens : [])].filter((it) => typeof it === 'string');
  if (!first) return <div className="g-middle">{icon}</div>;
  if (kind === 'filter') return <img src={files + first} alt="" onError={hidden} />;
  return (
    <div className="g-shows">
      <img src={files + first} alt="" onError={hidden} />
      {icon}
    </div>
  );
}

/** Its page in the gallery, of which a tile is the top. */
function Whole({ m, look, lang, app }: Shown) {
  const files = useFiles();
  const size = use(host, (h) => h.round?.size ?? 0);
  const icon = typeof m.icon === 'string' ? files + m.icon : null;
  const [about, description, news] = [both(m.about, lang), both(m.description, lang), both(m.news, lang)];
  const screens = Array.isArray(m.screens) ? m.screens.filter((s): s is string => typeof s === 'string').slice(0, 6) : [];
  return (
    <article className="g-page">
      <div className="g-cover" style={{ height: SCENE.h }}>
        <Scene m={m} look={look} lang={lang} />
      </div>
      <div className="g-head">
        {icon ? <img src={icon} alt="" onError={hidden} /> : <i />}
        <div>
          <h4>{nameOf(m)}</h4>
          <p>{app.by}</p>
        </div>
      </div>
      {about ? <p className="g-about">{about}</p> : null}
      <span className="a-button main g-go">{useGo(app)}</span>
      <ul className="g-facts">
        <li>
          <strong>{typeof m.age_rating === 'string' ? m.age_rating : '4+'}</strong>
          {app.age}
        </li>
        <li>
          <strong>{bytes(size, lang)}</strong>
          {app.size}
        </li>
        <li>
          <strong>{typeof m.release === 'string' ? m.release : ''}</strong>
          {app.release}
        </li>
      </ul>
      {screens.length ? (
        <div className="g-screens">
          {screens.map((s) => (
            <img key={s} src={files + s} alt="" onError={hidden} />
          ))}
        </div>
      ) : null}
      {news ? (
        <>
          <h5>{app.news}</h5>
          <p>{news}</p>
        </>
      ) : null}
      {description ? <p className="g-long">{description}</p> : null}
    </article>
  );
}

/** The sheet of the first time (components/creations): what it has, what is off until it is turned on, and what is never seen. */
function First({ m, look, lang, app }: Shown) {
  const formats = use(host, (h) => h.formats);
  const kind = use(host, (h) => h.project.kind);
  const permissions = readPermissions(m.permissions, kind);
  const { has, risky, later } = sorted(permissions);
  const hosts = readHosts(m.network);
  return (
    <div className="g-first">
      <i className="a-grabber" />
      <h2>{nameOf(m)}</h2>
      <List title={app.will} all={has} formats={formats} lang={lang} none={app.willNothing} />
      {risky.length ? <List title={app.ifYou} all={risky} formats={formats} lang={lang} hosts={hosts} off={look} /> : null}
      {later.length ? <List title={app.later} all={later} formats={formats} lang={lang} /> : null}
      <p className="g-never">{app.never}</p>
      <span className="a-button main">{useGo(app)}</span>
    </div>
  );
}

function List({
  title,
  all,
  formats,
  lang,
  none,
  hosts,
  off,
}: {
  title: string;
  all: readonly Permission[];
  formats: Formats | null;
  lang: Lang;
  none?: string;
  hosts?: string[];
  off?: Look;
}) {
  const means = (p: Permission) => formats?.permissions.find((it) => it.name === p)?.means[lang] ?? p;
  return (
    <div className="g-list">
      <h5>{title}</h5>
      {all.length ? null : <p>{none}</p>}
      {all.map((p) => (
        <div key={p}>
          <span>
            <Icon name={ICONS[PERMISSIONS[p].icon]} size={19} />
          </span>
          <p>
            {means(p)}
            {p === 'network' && hosts?.length ? <small>{hosts.join(', ')}</small> : null}
          </p>
          {off ? <i className="g-switch" /> : null}
        </div>
      ))}
    </div>
  );
}
