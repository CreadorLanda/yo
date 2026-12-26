import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { builderOf, type Builder, type Built } from '../build.ts';
import { Checker } from '../check.ts';
import { closedPage, type Closed } from '../closed.ts';
import { openInEditor } from '../editor.ts';
import { treeHash } from '../files.ts';
import type { Lang, Words } from '../lang.ts';
import { libraryOf, Maps } from '../maps.ts';
import { configFolder, DIST, versionOf } from '../places.ts';
import { CONFIG_FILE, kindOf, openProject, type Project } from '../project.ts';
import { teamOn } from '../server.ts';
import type { Problem } from '../types.ts';
import { watchTree, type Ear } from '../watch.ts';
import { Host, type Actions } from './host.ts';
import { fetchFor, modOf } from './mods.ts';
import { Pages } from './pages.ts';
import type { Round, Saved } from './protocol.ts';
import { editTheme, picturesOf } from './themes.ts';
import { Ways } from './ways.ts';
import { lookAtWorlds } from '../world-kit.ts';
import { begins, newWorld, openInGame } from './begins.ts';
import { hangsIn, modelsIn, readWorldFile, worldsIn, writeModel, writeWorldFile } from './worlds.ts';

/** Where the Studio is looked for first. The phones are on the next one. */
const PORT = 4870;
/** An editor saves in a few steps close together. An engine takes its time to export. */
const QUIET = { build: 12, folder: 220, run: 220 } as const;
/** Building for longer than this is said. */
const SLOW = 150;
/** Maps of the packages that a phone may still be running. */
const MAPS_KEPT = 4;

export type StudioOptions = {
  project: Project;
  lang: Lang;
  w: Words;
  port?: number;
  /** Starts from nothing and leaves nothing behind, as a test does. */
  clean?: boolean;
  /** Does not look for changes. */
  still?: boolean;
  /** The server that a real phone and the gallery are reached through. Without one there is neither. */
  api?: string;
  /** How many phones to begin with, whatever there was the last time. */
  phones?: number;
  actions?: Actions;
};

/**
 * A project, running: it is put together again on each change and handed out to
 * the phones of the page. `zwo dev` shows it to a person; `zwo test` and `zwo mcp`
 * open the same page with nobody in front of it.
 */
export class Studio {
  readonly host: Host;
  readonly pages: Pages;
  readonly checker = new Checker();
  private builder: Builder;
  private project: Project;
  private readonly maps = new Map<string, Maps>();
  private readonly ears = new Set<(built: Built, round: Round | null) => void>();
  private watching: Ear | null = null;
  private outside: { key: string; ears: Ear[] } = { key: '', ears: [] };
  private turning: Promise<void> | null = null;
  private again = false;
  private config = '';
  built: Built | null = null;
  private readonly ways: Ways | null = null;

  private constructor(
    private readonly o: StudioOptions,
    closed: Closed,
  ) {
    this.project = o.project;
    this.builder = builderOf(o.project, { dev: true }, o.w);
    this.config = this.readConfig();
    const kept = o.clean ? null : this.keptIn();
    const actions: Actions = { ...this.actions(), ...o.actions };
    this.host = new Host(
      {
        lang: o.lang,
        version: versionOf(),
        project: this.described(),
        manifest: null,
        round: null,
        worlds: worldsIn(o.project),
        models: [],
        hangs: hangsIn(o.project),
        busy: true,
        problems: [],
        findings: null,
        formats: null,
        pages: 0,
        phones: o.phones ?? null,
        saved: kept && existsSync(kept) ? readSaved(kept) : null,
        ...{ account: null, login: null, device: null, sending: null },
      },
      actions,
    );
    if (o.api) {
      // What is saved goes to a real phone too, when there is one.
      this.ways = new Ways({
        api: o.api,
        host: this.host,
        project: () => this.project,
        saved: (ear) => this.hear((_, round) => round && ear()),
      });
      Object.assign(actions, this.ways.actions());
    }
    this.pages = new Pages(
      closed,
      // Whoever runs tests, or is an agent, has the same luck each time (studio/within.ts).
      `${o.clean ? 'zwoTests=1;' : ''}${readFileSync(path.join(DIST, 'within.js'), 'utf8')}`,
      () => this.host.origins,
      (phone, file, near) => this.host.say({ type: 'missed', phone, file, near }),
    );
  }

  static async open(o: StudioOptions): Promise<Studio> {
    const it = new Studio(o, await closedPage());
    const first = o.port ?? PORT;
    await it.host.listen(o.clean ? 0 : first);
    const at = await it.pages.listen(o.clean ? 0 : Number(new URL(it.host.url).port) + 1);
    it.host.frames = [`http://*.localhost:${at}`, `http://localhost:${at}`, `http://127.0.0.1:${at}`];
    it.host.patch({ pages: at });
    void it.checker.formats().then((formats) => it.host.patch({ formats }));
    // It listens before it looks, so that nothing saved in between is missed.
    if (!o.still) await it.watch();
    await it.turn();
    // An engine that never exported has nothing to show yet, and nobody has to type what the project already says.
    if (it.project.run && !it.built && !o.clean) void it.export();
    return it;
  }

  /** Hears of each time it was put together, also when it did not work. */
  hear(ear: (built: Built, round: Round | null) => void): () => void {
    this.ears.add(ear);
    return () => this.ears.delete(ear);
  }

  private described() {
    const { root, how, manifest } = this.project;
    return {
      name: path.basename(root),
      root,
      how,
      kind: kindOf(manifest, this.built?.manifest ?? null),
      manifest: path.relative(root, manifest).replaceAll('\\', '/'),
    };
  }
  private readConfig(): string {
    const file = path.join(this.project.root, CONFIG_FILE);
    return existsSync(file) ? readFileSync(file, 'utf8') : '';
  }

  /** Puts it together now, or once more if that is already happening. */
  turn(): Promise<void> {
    if (this.turning) {
      this.again = true;
      return this.turning;
    }
    this.turning = (async () => {
      try {
        do {
          this.again = false;
          await this.once();
        } while (this.again);
      } finally {
        this.turning = null;
      }
    })();
    return this.turning;
  }

  private async once(): Promise<void> {
    const began = performance.now();
    const slow = setTimeout(() => this.host.patch({ busy: true }), SLOW);
    try {
      if (this.readConfig() !== this.config) await this.reopen();
      this.seeWorlds();
      const built = await this.builder.build();
      this.built = built;
      const refused = Pages.refuses(built.files);
      const problems = refused
        ? [...built.problems, { level: 'error' as const, text: this.o.w.studio.inner(refused.what), file: refused.path }]
        : built.problems;
      const wrong = problems.some((p) => p.level === 'error');
      const { state } = this.host;
      let round = state.round;
      if (!wrong) {
        const next = this.pages.put(built.files, built.manifest, treeHash(built.files.values()), 0, state.round);
        if (next) {
          round = {
            ...next,
            ms: Math.round(performance.now() - began),
            ...(built.kind === 'mod' ? { mod: modOf(built.files, built.manifest) } : {}),
            ...(built.worlds ? { worlds: built.worlds } : {}),
            ...(built.kind === 'theme' ? { pictures: picturesOf(built.files, built.manifest) } : {}),
          };
          this.maps.set(round.folder, new Maps(built.maps, path.relative(this.project.root, this.project.out).replaceAll('\\', '/') || '.'));
          for (const old of [...this.maps.keys()].slice(0, -MAPS_KEPT)) this.maps.delete(old);
        }
      }
      this.host.patch({
        round,
        problems: this.failed ? [this.failed, ...problems] : problems,
        busy: false,
        models: modelsIn(built.files.keys()),
        manifest: built.manifest ?? state.manifest,
        project: this.described(),
      });
      this.listenOutside(built.outside);
      for (const ear of this.ears) ear(built, wrong ? null : round);
      if (built.files.size) void this.check(built, round);
    } catch (e) {
      this.host.patch({
        busy: false,
        problems: [{ level: 'error', text: (e as Error).message, notes: [(e as { why?: string }).why ?? ''].filter(Boolean) }],
      });
    } finally {
      clearTimeout(slow);
    }
  }

  /** The editor hears of a world that changed before it is in a package, and also when the rest of the project does not build. */
  private seeWorlds(): void {
    const worlds = worldsIn(this.project);
    if (JSON.stringify(worlds) !== JSON.stringify(this.host.state.worlds)) this.host.patch({ worlds });
    const hangs = hangsIn(this.project);
    if (hangs !== this.host.state.hangs) this.host.patch({ hangs });
  }

  /** What the server would say of it, after the phones have it: nobody waits for this. */
  private async check(built: Built, round: Round | null): Promise<void> {
    const report = await this.checker.check(built.manifest ? built.kind : null, built.files, { team: !!this.o.api && (await teamOn(this.o.api, built.manifest?.id)) }).catch(() => null);
    // Something newer was saved meanwhile, and is on its way through here too.
    if (!report || this.built !== built) return;
    const maps = round && this.maps.get(round.folder);
    const findings = report.findings.map((f) => {
      const spot = f.line ? maps?.spot(f.path, f.line, 1) : null;
      const library = spot && libraryOf(spot.file);
      return library ? { ...f, library } : spot ? { ...f, spot } : f;
    });
    // The editor shows where nobody gets to. Here is what the file itself has.
    const worlds = await lookAtWorlds(this.project, { walk: false }).catch(() => []);
    if (this.built === built) this.host.patch({ findings: [...findings, ...worlds] });
  }

  private async reopen(): Promise<void> {
    this.config = this.readConfig();
    this.project = openProject(this.project.root, '/', this.o.w);
    await this.builder.close();
    this.builder = builderOf(this.project, { dev: true }, this.o.w);
  }

  private watch(): Promise<void> {
    const { root, how, out } = this.project;
    this.watching = watchTree(root, { quiet: QUIET[how], skip: how === 'build' ? [out] : [], changed: () => void (this.exporting ?? this.turn()) });
    return this.watching.ready;
  }
  /** Files of other folders that went in, as in a repository with several packages. */
  private listenOutside(files: readonly string[]): void {
    if (this.o.still) return;
    const folders = [...new Set(files.map((f) => path.dirname(f)))]
      .filter((d) => !d.split(path.sep).includes('node_modules') && !d.startsWith(DIST))
      .sort();
    const key = folders.join('\n');
    if (key === this.outside.key) return;
    this.outside.ears.forEach((ear) => ear.close());
    this.outside = { key, ears: folders.map((dir) => watchTree(dir, { quiet: QUIET.build, changed: () => void this.turn() })) };
  }

  /** Runs what exports the game, as its author would type it, and says what it says. One at a time. */
  export(): Promise<boolean> {
    if (this.exporting) return this.exporting;
    const now = this.exports();
    this.exporting = now;
    return now.finally(() => {
      if (this.exporting === now) this.exporting = null;
    });
  }
  private exporting: Promise<boolean> | null = null;
  /** Stays until an export works, whatever else is saved meanwhile. */
  private failed: Problem | null = null;
  private async exports(): Promise<boolean> {
    const { run, root } = this.project;
    if (!run) return false;
    this.failed = null;
    this.host.patch({ busy: true, problems: [] });
    const said: string[] = [];
    const code = await new Promise<number>((done) => {
      const child = spawn(run, { cwd: root, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
      const say = (wrong: boolean) => (part: Buffer) => {
        const text = part.toString('utf8').trimEnd();
        said.push(...text.split('\n'));
        this.host.say({ type: 'ran', text, wrong });
      };
      child.stdout.on('data', say(false));
      child.stderr.on('data', say(true));
      child.on('error', () => done(-1));
      child.on('close', (it) => done(it ?? -1));
      this.stopExport = () => child.kill();
    });
    this.stopExport = null;
    // From here on what is saved is heard again.
    this.exporting = null;
    if (code) {
      this.failed = {
        level: 'error',
        text: this.o.w.studio.exportFailed(run),
        notes: [
          said
            .filter((l) => l.trim())
            .slice(-3)
            .join('\n'),
        ].filter(Boolean),
      };
      this.host.patch({ busy: false, problems: [this.failed] });
      return false;
    }
    await this.turn();
    return true;
  }
  private stopExport: (() => void) | null = null;

  private keptIn(): string {
    return path.join(configFolder(), 'projects', `${createHash('sha256').update(this.project.root).digest('hex').slice(0, 24)}.json`);
  }

  private actions(): Actions {
    return {
      keep: ({ saved }) => {
        if (this.o.clean || typeof saved !== 'object' || saved === null) return;
        const file = this.keptIn();
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, JSON.stringify(saved));
      },
      stack: ({ folder, stack }) => ({
        steps: (this.maps.get(String(folder)) ?? this.ways?.mapsOf(String(folder)))?.steps(String(stack).slice(0, 8000)) ?? [],
      }),
      edit: ({ file, line, column }) => {
        const { root } = this.project;
        const full = path.resolve(root, String(file));
        if (!existsSync(full)) return { editor: null };
        return { editor: openInEditor(full, Number(line) || 1, Number(column) || 1) };
      },
      export: async () => ({ ok: await this.export() }),
      net: ({ request }) => fetchFor(this.host.state.manifest, request),
      world: ({ file }) => readWorldFile(this.project, file),
      keepWorld: ({ file, text, was }) => writeWorldFile(this.project, file, text, was),
      begins: () => ({ all: begins() }),
      newWorld: (given) => {
        const made = newWorld(this.project, given);
        this.seeWorlds();
        return made;
      },
      opensWorld: ({ file }) => ({ ok: openInGame(this.project, file) }),
      model: ({ name, data }) => ({ ok: writeModel(this.project, name, data) }),
      theme: ({ edits }) => ({ ok: editTheme(this.project, this.host.state.manifest?.theme, edits) }),
    };
  }

  async close(): Promise<void> {
    this.stopExport?.();
    await this.ways?.close();
    this.watching?.close();
    this.outside.ears.forEach((ear) => ear.close());
    this.host.close();
    this.pages.close();
    await Promise.all([this.builder.close(), this.checker.close()]);
  }
}

function readSaved(file: string): Saved | null {
  try {
    const it = JSON.parse(readFileSync(file, 'utf8')) as unknown;
    return typeof it === 'object' && it !== null ? (it as Saved) : null;
  } catch {
    return null;
  }
}
