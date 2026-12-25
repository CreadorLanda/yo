import { createRoot } from 'react-dom/client';
import { listen } from './actions.ts';
import { Bar } from './bar.tsx';
import { Dock } from './dock.tsx';
import { connect, host } from './host.ts';
import { begin as beginFrames } from './frames.ts';
import { begin as beginLines } from './lines.ts';
import { Palette } from './palette.tsx';
import { Panel } from './panel/panel.tsx';
import { begin as beginPhones } from './phones/all.ts';
import { findHosts } from './phones/phone.ts';
import { Stage } from './phones/stage.tsx';
import { ProblemCard } from './problem.tsx';
import { use } from './store.ts';
import { Tips } from './tips.tsx';
import { begin as beginUi, ui } from './ui.ts';
import { useWords } from './words/index.ts';
import './studio.css';

function Studio() {
  const w = useWords();
  const { panel, wide, toast, dark, lang } = use(ui, (u) => u);
  const { here, manifest, project } = use(host, (h) => h);
  document.title = typeof manifest?.name === 'string' && manifest.name ? manifest.name : project.name;
  document.documentElement.lang = lang;
  return (
    <div className="studio" data-look={dark} style={{ '--wide': panel ? `${wide}px` : '0px' } as React.CSSProperties}>
      <Bar />
      <main>
        <Stage />
        <ProblemCard />
        <Dock />
      </main>
      <Panel />
      <Palette />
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

await connect();
await findHosts();
beginUi();
beginLines();
beginFrames();
beginPhones();
listen();
createRoot(document.getElementById('studio')!).render(<Studio />);
