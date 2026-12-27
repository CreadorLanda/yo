import { createRoot } from 'react-dom/client';
import { listen } from './actions.ts';
import { Bar } from './bar.tsx';
import { Dock } from './dock.tsx';
import { connect, host } from './host.ts';
import { begin as beginDriver } from './driver.ts';
import { begin as beginFrames } from './frames.ts';
import { begin as beginLines } from './lines.ts';
import { Palette } from './palette.tsx';
import { Panel } from './panel/panel.tsx';
import { begin as beginPhones } from './phones/all.ts';
import { findHosts } from './phones/phone.ts';
import { Stage } from './phones/stage.tsx';
import { ProblemCard } from './problem.tsx';
import { SendSheet } from './send.tsx';
import { use } from './store.ts';
import { Tips } from './tips.tsx';
import { begin as beginUi, ui } from './ui.ts';
import { useWords } from './words/index.ts';
import { WorldPlace } from './world-place.tsx';
import './studio.css';

function Studio({ bare }: { bare: boolean }) {
  const w = useWords();
  const { panel: beside, aside, wide, toast, dark, lang } = use(ui, (u) => u);
  const { here, manifest, project, worlds } = use(host, (h) => h);
  const world = use(ui, (u) => u.place) === 'world' && worlds.length > 0;
  const panel = world ? aside : beside;
  document.title = typeof manifest?.name === 'string' && manifest.name ? manifest.name : project.name;
  document.documentElement.lang = lang;
  if (bare)
    return (
      <div className="studio bare">
        <main>
          <div className="table">
            <Stage />
          </div>
        </main>
      </div>
    );
  return (
    <div className="studio" data-look={dark} style={{ '--wide': panel ? `${wide}px` : '0px' } as React.CSSProperties}>
      <Bar />
      <main className={world ? 'at-world' : undefined}>
        <div className="table">
          <Stage />
          <ProblemCard />
          <Dock />
        </div>
        {worlds.length ? <WorldPlace /> : null}
      </main>
      <Panel />
      <Palette />
      <SendSheet />
      <Tips />
      {toast ? (
        <p className="toast" role="status" key={toast}>
          {toast}
        </p>
      ) : null}
      {here ? null : (
        <div className="stopped" role="alert">
          <strong>{w.gone}</strong>
          {w.goneMore}
        </div>
      )}
    </div>
  );
}

// With nobody in front of it there is only the table, for the command line to use.
const bare = new URLSearchParams(location.search).has('driver');
await connect();
await findHosts();
beginUi();
if (bare) ui.set({ sound: 'none', sharp: false });
beginLines();
beginFrames();
beginPhones(bare);
if (bare) beginDriver();
listen();
createRoot(document.getElementById('studio')!).render(<Studio bare={bare} />);
