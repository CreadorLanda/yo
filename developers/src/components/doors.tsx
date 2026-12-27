import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useState} from 'react';

import styles from './doors.module.css';

const paths = {
  mod: 'M9 4H4v5a3 3 0 1 1 0 6v5h5a3 3 0 1 1 6 0h5v-5a3 3 0 1 0 0-6V4h-5a3 3 0 1 0-6 0Z',
  bot: 'M12 7V3H9 M4 10q0-3 3-3h10q3 0 3 3v7q0 3-3 3H7q-3 0-3-3Z M1 12v3m22-3v3M9 12v3m6-3v3',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  go: 'M6 18 18 6M6 6h12v12',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  copy: 'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM4 15H3V5q0-2 2-2h10v1',
  check: 'M4 12l5 5L20 6',
  api: 'M8 6 2 12l6 6m8-12 6 6-6 6M14 3l-4 18',
  games: 'm12 2 9 5v10l-9 5-9-5V7Zm0 20V12l9-5M3 7l9 5',
  terminal: 'm4 6 6 6-6 6m9 0h8',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14',
};
type SymbolName = keyof typeof paths;
function Icon({name, size = 20}: {name: SymbolName; size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

function Command({value, pt}: {value: string; pt: boolean}) {
  const [state, setState] = useState<'idle' | 'done' | 'error'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState('done');
    } catch {
      setState('error');
    }
    setTimeout(() => setState('idle'), 2200);
  };
  const label = pt ? 'Copiar comando' : 'Copy command';
  return (
    <div className={styles.command}>
      <span aria-hidden="true">$</span>
      <code>{value}</code>
      <button type="button" onClick={copy} title={label} aria-label={label + ' ' + value}>
        <Icon name={state === 'done' ? 'check' : 'copy'} size={17} />
      </button>
      <span role="status">
        {state === 'done' && (pt ? 'Copiado' : 'Copied')}
        {state === 'error' && (pt ? 'Selecione e copie o comando' : 'Select and copy the command')}
      </span>
    </div>
  );
}

export function Doors() {
  const {i18n} = useDocusaurusContext();
  const pt = i18n.currentLocale === 'pt';
  const search = useBaseUrl('/search');
  const art = useBaseUrl('/img/workbench.svg');
  const guides = [
    {
      name: 'Mods', icon: 'mod', to: '/mods', command: 'zwo new mod-command',
      text: pt ? 'Adicione comandos, mensagens interativas e ecrãs às conversas com TypeScript e JSX.' : 'Add commands, interactive messages and screens to chats with TypeScript and JSX.',
      start: pt ? 'Criar um mod' : 'Build a mod',
      ref: pt ? 'Referência do SDK' : 'SDK reference', target: '/creations/reference/mod',
    },
    {
      name: 'Bots', icon: 'bot', to: '/bots', command: 'bun add @zwosocial/bot',
      text: pt ? 'Crie um bot em TypeScript ou Go que responda a mensagens e ligue serviços externos.' : 'Build a bot in TypeScript or Go that replies to messages and connects external services.',
      start: pt ? 'Criar um bot' : 'Build a bot',
      ref: pt ? 'Referência da API' : 'API reference', target: '/api/reference',
    },
  ] as const;
  const resources = [
    ['games', pt ? 'Jogos e mundos 3D' : 'Games and 3D worlds', '/creations/quick-start'],
    ['terminal', pt ? 'Comandos da CLI' : 'CLI commands', '/creations/cli'],
    ['book', pt ? 'Guias dos bots' : 'Bot guides', '/guides/commands'],
    ['api', pt ? 'Componentes de UI' : 'UI components', '/creations/mods/components'],
  ] as const;
  return (
    <div className={styles.home}>
      <header className={styles.hero}>
        <div className={styles.intro}>
          <div className={styles.eyebrow}><Icon name="book" size={16} />{pt ? 'Documentação' : 'Developer documentation'}</div>
          <h1>{pt ? 'Crie para o ' : 'Build for '}<span>ZwoSocial</span></h1>
          <p>{pt ? 'Guias, exemplos de código e referências para desenvolver mods, bots e jogos no ZwoSocial.' : 'Guides, code examples and API references for building mods, bots and games on ZwoSocial.'}</p>
          <form className={styles.search} action={search} role="search">
            <Icon name="search" size={21} />
            <input type="search" name="q" required aria-label={pt ? 'Pesquisar na documentação' : 'Search documentation'} placeholder={pt ? 'Pesquisar nos guias…' : 'Search the guides…'} />
            <button type="submit" aria-label={pt ? 'Pesquisar' : 'Search'}><Icon name="arrow" /></button>
          </form>
        </div>
        <img className={styles.art} src={art} alt="" width="528" height="310" />
      </header>
      <div className={styles.doors}>
        {guides.map((guide) => (
          <section key={guide.name} className={styles.door}>
            <h2>
              <span className={styles.badge}><Icon name={guide.icon} size={25} /></span>
              <Link to={guide.to}>{guide.name}</Link>
            </h2>
            <p>{guide.text}</p>
            <Command value={guide.command} pt={pt} />
            <div className={styles.links}>
              <Link to={guide.to}>{guide.start} <Icon name="arrow" size={16} /></Link>
              <Link to={guide.target}>{guide.ref}</Link>
            </div>
          </section>
        ))}
      </div>
      <section className={styles.explore}>
        <h2>{pt ? 'Outros guias' : 'More guides'}</h2>
        <div>
          {resources.map(([icon, label, to]) => (
            <Link key={to} to={to}><Icon name={icon} />{label}<Icon name="go" size={16} /></Link>
          ))}
        </div>
      </section>
    </div>
  );
}
