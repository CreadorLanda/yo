import { actionOf, can } from './actions.ts';
import { DeviceButton } from './device.tsx';
import { host } from './host.ts';
import { Icon } from './icon.tsx';
import { nameOf, useFiles } from './phones/app-parts.tsx';
import { use } from './store.ts';
import { ui } from './ui.ts';
import type { IconName } from './drawn.ts';
import { useWords } from './words/index.ts';

const KINDS: Record<string, IconName> = { game: 'game', mod: 'package', theme: 'palette', filter: 'camera' };

/** What is being made, whether it builds, and the two ways out of here: a real phone, and the gallery. */
export function Bar() {
  const w = useWords();
  const { manifest, project, round, busy, problems, here } = use(host, (h) => h);
  const { sound, panel } = use(ui, (u) => u);
  const files = useFiles();
  const icon = typeof manifest?.icon === 'string' && files ? files + manifest.icon : null;
  const broken = problems.some((p) => p.level === 'error');
  const release = typeof manifest?.release === 'string' ? manifest.release : '';
  const run = (id: string) => ({ onClick: () => actionOf(id).run(), 'data-keys': actionOf(id).keys });
  return (
    <header className="bar">
      <div className="made">
        <span className="made-icon">
          {icon ? (
            <img src={icon} alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
          ) : (
            <Icon name={KINDS[project.kind]} size={16} />
          )}
        </span>
        <h1>{nameOf(manifest, project.name)}</h1>
        <small>{release}</small>
        <p className={!here || broken ? 'state wrong' : 'state'} role="status">
          {!here ? w.gone : busy ? w.building : broken ? w.broken : round ? w.ready(round.ms) : ''}
        </p>
      </div>
      <div className="ways">
        {project.how === 'run' ? (
          <button type="button" className="tool only" aria-label={w.exportAgain} data-tip={w.exportAgain} disabled={busy} {...run('export')}>
            <Icon name="build" />
          </button>
        ) : null}
        {can('sound') ? (
          <button type="button" className="tool only" aria-label={w.sound[sound]} data-tip={w.sound[sound]} {...run('sound')}>
            <Icon name={sound === 'none' ? 'quiet' : 'loud'} />
            {sound === 'all' ? <i className="all" /> : null}
          </button>
        ) : null}
        <button type="button" className="tool only" aria-label={w.palette.ask} data-tip={w.palette.ask} {...run('palette')}>
          <Icon name="search" />
        </button>
        <button
          type="button"
          className="tool only"
          aria-label={panel ? w.hidePanel : w.showPanel}
          data-tip={panel ? w.hidePanel : w.showPanel}
          {...run('panel')}
        >
          <Icon name="sidebar" />
        </button>
        <span className="gap" />
        <DeviceButton />
        <button type="button" className="primary" aria-haspopup="dialog" data-tip={w.ways.sendMore} {...run('send')}>
          {w.send}
        </button>
      </div>
      {busy ? <i className="waiting" /> : null}
    </header>
  );
}
