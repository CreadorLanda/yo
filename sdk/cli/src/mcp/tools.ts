import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { create } from '../commands/new.ts';
import { findingsOf } from '../commands/check.ts';
import { placeOf } from '../commands/say-findings.ts';
import { sendBuilt } from '../commands/submit.ts';
import { connect, speaking } from '../commands/with-account.ts';
import { Out } from '../out.ts';
import type { LineSaid, PhoneSays, PhoneSet, RoomSeen } from '../play/driver.ts';
import { Play, Player, type At } from '../play/play.ts';
import { kindOf, MOD_FILE, openProject, readManifest, rootOf, type Project } from '../project.ts';
import type { Run } from '../run.ts';
import { bytes } from '../say.ts';
import { mineOf } from '../server.ts';
import { templates } from '../templates.ts';
import { wordsOf } from '../lang.ts';
import { runAll } from '../test/all.ts';
import { testFiles } from '../test/run.ts';
import type { Finding, Manifest, Problem } from '../types.ts';
import { shownOf, wayOf } from '../way.ts';
import { worldTools } from './worlds.ts';
import { text, type Answer, type Content, type Tool } from './server.ts';

const PHONES = 8;
/** Of what broke since the last answer, told without being asked. */
const NEWS = 6;
const LINES = 60;

const phone = { type: 'integer', minimum: 1, maximum: PHONES, description: 'Which phone, from 1. Without it, the first.' };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const lineOf = (l: LineSaid) =>
  `${l.level === 'log' ? '' : `${l.level} `}[${l.phones.join(',')}] ${l.text}${l.times > 1 ? ` (${l.times} times)` : ''}${l.at ? `  at ${l.at.file}:${l.at.line}` : ''}`;
const problemOf = (p: Problem) =>
  [
    `${p.file ? `${p.file}:${p.line}:${p.column}: ` : ''}${p.text}`,
    ...(p.around ?? []).map((l) => `${l.line === p.line ? '>' : ' '} ${l.line}  ${l.text}`),
  ].join('\n');
const findingOf = (f: Finding, project: Project) => `${f.level} ${placeOf(f, project)}: ${f.message.en} ${f.fix.en}`;

/** One phone, in one line: only what is not as it usually is. */
function stateOf(p: PhoneSays): string {
  const { theme, dark, device, turned, lang, letters, calm, net, slow } = p.set;
  const on = [
    `${theme}${dark ? ' dark' : ''}`,
    `${device}${turned ? ' turned' : ''}`,
    lang,
    letters > 1 && `letters ${letters}`,
    calm && 'calm',
    net !== 'good' && `network ${net}`,
    slow > 1 && `${slow}x slower`,
  ].filter(Boolean);
  const how = !p.open
    ? 'left the game'
    : p.trouble === 'late'
      ? 'never showed a picture'
      : p.trouble === 'stuck'
        ? 'stopped answering'
        : !p.painted
          ? 'opening'
          : p.asks
            ? `asks the person ${{ share: `to send ${JSON.stringify(p.asks.card).slice(0, 200)}`, join: 'to come into a room', invite: 'to invite somebody' }[p.asks.what]}`
            : p.call
              ? 'a call is over it'
              : p.fallen
                ? 'fell from the network'
                : p.watches
                  ? 'watches'
                  : 'playing';
  return `${p.id} ${p.name}: ${how} (${on.join(', ')})`;
}

/** A room in words: people by their names, since nobody can tell their ids apart. */
function roomOf({ me, host, people, state, mine }: RoomSeen): string {
  const names = new Map(people.map((p) => [p.id, p.name]));
  const named = (v: unknown) => [...names].reduce((s, [id, name]) => s.replaceAll(`"${id}"`, `<${name}>`), JSON.stringify(v));
  return [
    `As ${names.get(me)} sees it:`,
    ...people.map((p) => `${p.name}: ${p.seat === null ? 'watches' : `seat ${p.seat + 1}`}${p.id === host ? ', the host' : ''}`),
    `state ${named(state)}`,
    ...Object.entries(mine).map(([id, own]) => `own of ${names.get(id) ?? id} ${named(own)}`),
  ].join('\n');
}

/** What an agent works with: one project at a time, open in a Studio that nobody has to look at. */
export class Desk {
  private play: Play | null = null;
  private project: Project | null = null;
  private seen = 0;
  constructor(
    private readonly run: Run,
    private readonly o: { folder: string; show: boolean; yes: boolean },
  ) {}

  private folder(): string {
    return this.project?.root ?? this.o.folder;
  }

  async close(): Promise<void> {
    await this.play?.close();
    this.play = null;
  }

  /** The table, with the project as it is now. It is opened the first time that something needs it. */
  private async table(phones?: number): Promise<Play> {
    if (!this.play) {
      const { w, lang } = this.run;
      this.project = openProject(rootOf(this.folder()) ?? this.folder(), '/', w);
      this.play = await Play.open({ project: this.project, lang, w, show: this.o.show });
      this.seen = 0;
      phones ??= 1;
    }
    const { play } = this;
    // What was saved a moment ago is what the agent means to look at.
    await play.studio.turn();
    if (phones !== undefined) await play.page.phones(phones);
    await play.fit();
    await this.settled(play);
    return play;
  }
  /** Waits for every phone to have the last version, and its first picture. One that breaks does not hold the others. */
  private async settled(play: Play): Promise<void> {
    for (const end = Date.now() + 12_000; Date.now() < end; await wait(30)) {
      const all = await play.page.phones();
      if (all.every((p) => !p.open || p.trouble || (p.painted && p.folder === p.wants))) break;
      const { problems } = await play.page.studio();
      if (problems.some((p) => p.level === 'error') && !all.some((p) => p.folder)) break;
    }
  }
  private async one(given: Record<string, unknown>): Promise<Player> {
    const play = await this.table();
    const id = (given.phone as number | undefined) ?? 1;
    const all = await play.page.phones();
    const it = all.find((p) => p.id === id);
    if (!it) throw new Error(`There is no phone ${id}: there ${all.length === 1 ? 'is 1' : `are ${all.length}`}. Use "phones" to have more.`);
    return new Player(play, it.id, it.name);
  }

  /** What went wrong since the last answer. An agent that does not ask is told all the same. */
  private async news(play: Play): Promise<string[]> {
    const { problems } = await play.page.studio();
    const wrong = problems.filter((p) => p.level === 'error');
    const said = await play.page.lines(this.seen);
    this.seen = said.at(-1)?.n ?? this.seen;
    const broke = said.filter((l) => l.level === 'error' || l.level === 'warn');
    return [
      ...(wrong.length ? [`It does not build, and the phones have the last version that did:\n${wrong.slice(0, 3).map(problemOf).join('\n')}`] : []),
      ...(broke.length ? [`New in the console:\n${broke.slice(-NEWS).map(lineOf).join('\n')}`] : []),
    ];
  }
  private async tell(play: Play, words: string, more: Content[] = []): Promise<Answer> {
    return { content: [...more, { type: 'text', text: [words, ...(await this.news(play))].filter(Boolean).join('\n\n') }] };
  }
  private async pictureOf(play: Play, id?: number): Promise<Content> {
    // As a JPEG: it is a tenth of the PNG, and nobody measures points in it.
    await play.fit();
    const clip = id === undefined ? undefined : await play.page.where(id);
    const data = await play.tab.shot({
      format: 'jpeg',
      quality: 82,
      ...(clip ? { clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: 1 } } : {}),
    });
    return { type: 'image', data: data.toString('base64'), mimeType: 'image/jpeg' };
  }

  tools(): Tool[] {
    return [
      ...this.all(),
      ...worldTools({
        project: () => (this.project ??= openProject(rootOf(this.folder()) ?? this.folder(), '/', this.run.w)),
        // A picture of a world needs a page, and no phone on it.
        page: () => this.table(this.play ? undefined : 0),
      }),
    ];
  }
  private all(): Tool[] {
    const act =
      (f: (p: Player, given: Record<string, unknown>) => Promise<string>, picture = false) =>
      async (given: Record<string, unknown>) => {
        const p = await this.one(given);
        const words = await f(p, given);
        return this.tell(this.play!, words, picture || given.look ? [await this.pictureOf(this.play!, p.id)] : []);
      };
    const look = { type: 'boolean', description: 'Also answer with a picture of that phone afterwards.' };
    return [
      {
        name: 'templates',
        title: 'Templates',
        description: 'Lists what a new project can start from. Use it before new_project.',
        input: { type: 'object', properties: {} },
        looks: true,
        run: async () =>
          templates()
            .map((t) => `${t.name} (${t.kind}${t.engine ? `, ${t.engine}` : ''}): ${t.about.en}`)
            .join('\n'),
      },
      {
        name: 'new_project',
        title: 'New project',
        description: 'Makes a folder with a project that already runs, and works on it from here on. Then edit its files and look at it.',
        input: {
          type: 'object',
          properties: {
            template: { type: 'string', description: 'A name from "templates".' },
            name: { type: 'string', description: 'What it is called, up to 40 letters.' },
            folder: { type: 'string', description: 'Where. Without it, a folder with its name.' },
          },
          required: ['template', 'name'],
        },
        run: async ({ template, name, folder }) => {
          await this.close();
          const quiet = new Out(true, { write: () => true });
          let made: { folder?: string } = {};
          quiet.answer = (v: object) => void (made = v as typeof made);
          await create({
            ...this.run,
            out: quiet,
            cwd: this.o.folder,
            args: [String(template)],
            flags: { name: String(name), open: false, yes: true, ...(folder ? { in: String(folder) } : {}) },
          });
          this.project = openProject(made.folder, '/', this.run.w);
          return `Made in ${made.folder}. Its files: ${[
            ...new Set(
              readdirSync(made.folder!, { recursive: true })
                .map(String)
                .filter((f) => !/node_modules|^\.|\.(webp|png)$/.test(f) && /\.\w+$/.test(f)),
            ),
          ].join(', ')}`;
        },
      },
      {
        name: 'open_project',
        title: 'Open a project',
        description: 'Works on another folder. Without this, the project is the folder the server was started in.',
        input: { type: 'object', properties: { folder: { type: 'string' } }, required: ['folder'] },
        run: async ({ folder }) => {
          const next = openProject(path.resolve(this.o.folder, String(folder)), '/', this.run.w);
          await this.close();
          this.project = next;
          const play = await this.table(1);
          return this.tell(play, `Open: ${next.root}`);
        },
      },
      {
        name: 'phones',
        title: 'Phones',
        description:
          'Puts phones on the table (1 to 8, all in the same room) and changes how they are: theme, light or dark, size, language, letters, network, speed. Without "phone" the change is for all of them. With nothing, says how each one is.',
        input: {
          type: 'object',
          properties: {
            count: { type: 'integer', minimum: 1, maximum: PHONES, description: 'How many phones there are.' },
            phone,
            theme: {
              type: 'string',
              description:
                'A theme of the app: official-default, official-liquid, coral-dawn, ocean-glass, paper-minimal, midnight-ink, sunset-blvd…',
            },
            dark: { type: 'boolean' },
            device: { type: 'string', enum: ['small', 'common', 'iphone', 'tablet'], description: 'small is 360x640, what many people have.' },
            turned: { type: 'boolean', description: 'Lying on its side.' },
            lang: { type: 'string', enum: ['pt', 'en'] },
            letters: { type: 'number', enum: [1, 1.3, 1.6], description: 'How big the person likes letters.' },
            calm: { type: 'boolean', description: 'The person asked for less movement.' },
            net: { type: 'string', enum: ['good', 'mobile', 'bad', 'none'] },
            character: { type: 'string', description: 'What the character of the person looks like in 3D games: the text of player.look, like 1.s2h7k0f3t8b0o4w5n10.D9553F.F1E7D2.' },
            slow: { type: 'number', enum: [1, 4, 6], description: 'How many times slower than this computer.' },
            look,
          },
        },
        run: async ({ count, phone: id, look: picture, ...set }) => {
          const play = await this.table(count as number | undefined);
          if (Object.keys(set).length) {
            const those = (await play.page.phones()).filter((p) => id === undefined || p.id === id);
            for (const p of those) await play.page.set(p.id, set as Partial<PhoneSet>);
            await play.fit();
            await this.settled(play);
          }
          const all = await play.page.phones();
          return this.tell(play, all.map(stateOf).join('\n'), picture ? [await this.pictureOf(play, id as number | undefined)] : []);
        },
      },
      {
        name: 'look',
        title: 'Look',
        description:
          'A picture of one phone, or of all of them side by side without "phone". Use it after each change: what the game looks like cannot be known from its code.',
        input: { type: 'object', properties: { phone: { ...phone, description: 'Which phone. Without it, all of them.' } } },
        looks: true,
        run: async ({ phone: id }) => {
          if (id !== undefined) await this.one({ phone: id });
          const play = await this.table();
          return this.tell(play, (await play.page.phones()).map(stateOf).join('\n'), [await this.pictureOf(play, id as number | undefined)]);
        },
      },
      {
        name: 'tap',
        title: 'Tap',
        description:
          'Touches a phone: something on the page ("what": a CSS selector, or "text=Play") or a place (x and y in the points of the phone). "ms" keeps the finger down.',
        input: {
          type: 'object',
          properties: {
            phone,
            what: { type: 'string' },
            x: { type: 'number' },
            y: { type: 'number' },
            ms: { type: 'integer', minimum: 1, maximum: 10_000 },
            look,
          },
        },
        run: act(async (p, { what, x, y, ms }) => {
          if (what !== undefined) await p.tap(String(what));
          else if (x === undefined || y === undefined) throw new Error('Say "what", or "x" and "y".');
          else await p.hold([x as number, y as number], (ms as number | undefined) ?? 40);
          await wait(120);
          return `Touched ${what ?? `${String(x)}, ${String(y)}`} on ${p.name}'s phone.`;
        }),
      },
      {
        name: 'drag',
        title: 'Drag',
        description: 'Moves a finger through points on a phone, in the points of its screen: [[180, 500], [180, 200]].',
        input: {
          type: 'object',
          properties: {
            phone,
            points: { type: 'array', items: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 }, description: 'At least two.' },
            ms: { type: 'integer', minimum: 16, maximum: 10_000, description: 'How long it takes. 250 without it.' },
            look,
          },
          required: ['points'],
        },
        run: act(async (p, { points, ms }) => {
          const all = points as [At, At][];
          if (all.length < 2 || !all.every((it) => Array.isArray(it) && it.length === 2 && it.every((v) => typeof v === 'number')))
            throw new Error('"points" is a list of at least two [x, y].');
          await p.drag(all, ms as number | undefined);
          await wait(120);
          return `Dragged on ${p.name}'s phone.`;
        }),
      },
      {
        name: 'press_key',
        title: 'Press a key',
        description:
          'Presses a key in the game, for games that are also played in a browser: "ArrowLeft", "a", " ". Phones have no keyboard, so a game cannot need one.',
        input: {
          type: 'object',
          properties: { phone, key: { type: 'string' }, ms: { type: 'integer', minimum: 1, maximum: 10_000 }, look },
          required: ['key'],
        },
        run: act(async (p, { key, ms }) => {
          await p.key(String(key), ms as number | undefined);
          return `Pressed ${JSON.stringify(key)} on ${p.name}'s phone.`;
        }),
      },
      {
        name: 'wait_for',
        title: 'Wait for',
        description:
          'Waits until something can be seen on a phone ("what": a CSS selector or "text=…"), or until a JavaScript expression in the game is true ("js").',
        input: {
          type: 'object',
          properties: {
            phone,
            what: { type: 'string' },
            js: { type: 'string' },
            ms: { type: 'integer', minimum: 1, maximum: 60_000, description: 'At most this long. 5000 without it.' },
            look,
          },
        },
        looks: true,
        run: act(async (p, { what, js, ms }) => {
          const within = (ms as number | undefined) ?? 5000;
          if (what !== undefined) return `There: ${JSON.stringify(await p.see(String(what), { within }))}`;
          if (js === undefined) throw new Error('Say "what" or "js".');
          for (const end = Date.now() + within; ; await wait(30)) {
            const got = await p.eval(`() => (${String(js)})`);
            if (got) return `It is ${JSON.stringify(got)}`;
            if (Date.now() > end) throw new Error(`After ${within} ms it is still ${JSON.stringify(got)}`);
          }
        }),
      },
      {
        name: 'run_js',
        title: 'Run JavaScript in the game',
        description:
          'Answers with what a JavaScript expression is worth in the page of the game, on one phone. To read what cannot be seen, or to bring the game to a certain moment.',
        input: {
          type: 'object',
          properties: { phone, js: { type: 'string', description: 'An expression. It may be a promise.' }, look },
          required: ['js'],
        },
        run: act(async (p, { js }) => {
          const got = JSON.stringify(await p.eval(`() => (${String(js)})`));
          return got === undefined ? 'undefined' : got.length > 8000 ? `${got.slice(0, 8000)}… (${got.length} letters)` : got;
        }),
      },
      {
        name: 'console',
        title: 'Console',
        description:
          'What the game wrote with console.log, its errors and what the closed page stopped, each with the file and line of the project. Errors that are new are told with every other answer too.',
        input: {
          type: 'object',
          properties: {
            phone: { ...phone, description: 'Of which phone. Without it, of all.' },
            words: { type: 'string', description: 'Only lines with these words.' },
            errors: { type: 'boolean', description: 'Only errors and warnings.' },
          },
        },
        looks: true,
        run: async ({ phone: id, words, errors }) => {
          const play = await this.table();
          const all = (await play.page.lines()).filter(
            (l) =>
              (id === undefined || l.phones.includes(id as number)) &&
              (!errors || l.level === 'error' || l.level === 'warn') &&
              (!words || l.text.toLowerCase().includes(String(words).toLowerCase())),
          );
          this.seen = Math.max(this.seen, all.at(-1)?.n ?? 0);
          const last = all.slice(-LINES);
          return text(
            last.length
              ? `${all.length > last.length ? `The last ${last.length} of ${all.length}:\n` : ''}${last.map(lineOf).join('\n')}`
              : 'Nothing.',
          );
        },
      },
      {
        name: 'room',
        title: 'Room',
        description:
          'What a phone knows of the room: who is there, who decides (the host), the state and what each player set. Compare two phones to see whether they agree.',
        input: { type: 'object', properties: { phone } },
        looks: true,
        run: act(async (p) => {
          const room = await p.room();
          return room
            ? roomOf(room)
            : `${p.name} is in no room. A game goes into one with zwo.rooms.join(), and its manifest needs the permission "rooms".`;
        }),
      },
      {
        name: 'happen',
        title: 'Make something happen',
        description:
          'What happens to people while they play: "fall" loses the network for "ms", "ring" is a call that comes in and "hang_up" ends it, "leave" goes back to the chat, "enter" opens the game again at the table where the others are ("data": from a card that somebody sent), "reload" opens it anew, "watch" and "play" change who has a seat, "yes" and "no" answer what the game asked of the person.',
        input: {
          type: 'object',
          properties: {
            phone,
            what: { type: 'string', enum: ['fall', 'ring', 'hang_up', 'leave', 'enter', 'reload', 'watch', 'play', 'yes', 'no'] },
            ms: { type: 'integer', minimum: 100, maximum: 120_000, description: 'For "fall". 10000 without it.' },
            data: { description: 'For "enter": what comes in zwo.start.data.' },
            look,
          },
          required: ['what'],
        },
        run: act(async (p, { what, ms, data }) => {
          const does: Record<string, () => Promise<unknown>> = {
            fall: () => p.fall((ms as number | undefined) ?? 10_000),
            ring: () => p.ring(),
            hang_up: () => p.hangUp(),
            leave: () => p.leave(),
            enter: () => p.enter(data === undefined ? { room: true } : { from: 'Mauro', data }),
            reload: () => p.reload(),
            watch: () => p.watch(true),
            play: () => p.watch(false),
            yes: () => p.answer(true),
            no: () => p.answer(false),
          };
          await does[String(what)]();
          await wait(150);
          return stateOf(await p.says());
        }),
      },
      {
        name: 'kept',
        title: 'What is kept',
        description:
          'What the game keeps on a phone with zwo.storage. Give "set" to change it ({ "level": 9 }, null takes one out): the game reads it when it opens, so follow with happen "reload".',
        input: { type: 'object', properties: { phone, set: { type: 'object' } } },
        run: act(async (p, { set }) => {
          for (const [key, value] of Object.entries((set as object | undefined) ?? {})) await this.play!.page.keep(p.id, key, value ?? undefined);
          return JSON.stringify(await p.kept(), null, 1);
        }),
      },
      {
        name: 'frames',
        title: 'Frames',
        description:
          'How it runs: frames a second, the worst wait between two, memory, and how long it took to open. Slow the phones with "phones" (slow: 4) to see it as on a cheap Android. Watches for "ms" first.',
        input: { type: 'object', properties: { ms: { type: 'integer', minimum: 500, maximum: 30_000, description: '2500 without it.' } } },
        looks: true,
        run: async ({ ms }) => {
          const play = await this.table();
          await wait((ms as number | undefined) ?? 2500);
          const all = await play.page.phones();
          return this.tell(
            play,
            all
              .map(
                (p) =>
                  `${p.id} ${p.name}: ${p.frames ? `${p.frames.fps} a second, worst wait ${Math.round(p.frames.worst)} ms, ${p.frames.long} over 50 ms${p.frames.memory ? `, ${bytes(p.frames.memory, 'en')}` : ''}` : 'nothing drawn yet'}, opened in ${p.openedIn ?? '?'} ms${p.set.slow > 1 ? `, ${p.set.slow}x slower` : ''}`,
              )
              .join('\n'),
          );
        },
      },
      {
        name: 'check',
        title: 'Check',
        description:
          'What the server would say if it were sent now: what would have it refused (error), what a reviewer will look at (warning) and what would be better (hint), each with how to fix it. Use it before saying that something is ready.',
        input: { type: 'object', properties: {} },
        looks: true,
        run: async () => {
          const { findings, project } = await this.found();
          return findings.length ? findings.map((f) => findingOf(f, project)).join('\n') : 'The server takes this.';
        },
      },
      {
        name: 'run_tests',
        title: 'Run the tests',
        description:
          'Plays tests/*.test.ts, each with the phones it asks for. A failure says what was expected, the line, what broke in the game, and shows the phones. How to write them is in the resource zwo://types/test.',
        input: {
          type: 'object',
          properties: {
            only: { type: 'string', description: 'Only the tests with these words in their name.' },
            update: { type: 'boolean', description: 'Keep the pictures again.' },
          },
        },
        run: async ({ only, update }) => {
          const { w } = this.run;
          const project = (this.project ??= openProject(rootOf(this.folder()) ?? this.folder(), '/', w));
          const files = testFiles(project.root, []);
          const kind = kindOf(project.manifest, path.basename(project.manifest) === MOD_FILE ? readManifest(project.manifest, project.root, w) : null);
          if (!files.length) return `There are no tests yet. ${wordsOf('en').test.noneWhy[kind]}`;
          let played: Play | null = null;
          let count = 0;
          const results = await runAll({
            project,
            files,
            w,
            only: only as string | undefined,
            update: !!update,
            told: () => {},
            table: async () => {
              played = await this.table();
              count = (await played.page.phones()).length;
              return played;
            },
          });
          const failed = results.filter((r) => r.how === 'failed');
          const said = results.map(
            (r) =>
              `${r.how} ${r.file}: ${r.name}${r.error ? `\n  ${r.error.message}${r.error.spot ? `\n  at ${r.error.spot.file}:${r.error.spot.line}` : ''}${(r.console ?? []).map((l) => `\n  ${lineOf(l)}`).join('')}` : ''}${(r.said ?? []).map((l) => `\n  the test wrote: ${l}`).join('')}`,
          );
          const content: Content[] = [{ type: 'text', text: said.join('\n') || '0 tests ran: none has those words in its name.' }];
          for (const r of failed.slice(0, 2))
            if (r.picture) content.push({ type: 'image', data: readFileSync(r.picture).toString('base64'), mimeType: 'image/png' });
          const wrong = failed.length > 0 || !results.length;
          // Tests with no browser have phones of their own. The others leave these as they were at the end of the last one.
          if (!played) return { content, isError: wrong };
          await (played as Play).page.reset();
          await (played as Play).page.phones(count || 1);
          return { content, isError: wrong };
        },
      },
      {
        name: 'review',
        title: 'How the review goes',
        description:
          'Where each version that was sent is: with the testers, waiting for a person of the team, refused (and why), in the gallery. Needs the person to have signed in with "zwo login".',
        input: { type: 'object', properties: {} },
        looks: true,
        run: async () => {
          const { api, base } = connect(this.run);
          const { manifest } = await this.opened();
          const mine = await speaking(this.run, base, () => mineOf(api, String(manifest.id)));
          if (!mine) return `Nothing of ${String(manifest.id)} was sent yet.`;
          const { live, before } = shownOf(mine);
          const { w, lang } = this.run;
          return [
            ...(mine.off ? [`Switched off by the team: ${mine.offReason}`] : []),
            ...live.map(
              (v) =>
                `${v.release} (${v.channel}): ${wayOf(v, w, lang)
                  .map((s) => `${{ done: '+', now: '>', broken: 'x', next: '-' }[s.state]} ${s.name}`)
                  .join(', ')}${v.reason ? `. ${v.reason}` : ''}`,
            ),
            ...before.map((v) => `${v.release}: ${v.state}${v.reason ? `. ${v.reason}` : ''}`),
            `${mine.counts.users} people have it, ${mine.counts.testers} test it, ${mine.counts.errors} errors were told. See them with: npx zwo errors`,
          ].join('\n');
        },
      },
      {
        name: 'send_to_testers',
        title: 'Send to the testers',
        description:
          'Sends the project as it is now to the people who test it. They get it at once. It only works when the person started this server with --yes, and otherwise answers with the command for them to type.',
        input: { type: 'object', properties: { notes: { type: 'string', description: 'What there is to try, for the testers to read.' } } },
        run: async ({ notes }) => {
          const { findings, project, built } = await this.found({ maps: true });
          const errors = findings.filter((f) => f.level === 'error');
          if (errors.length) throw new Error(`It would be refused:\n${errors.map((f) => findingOf(f, project)).join('\n')}`);
          if (!this.o.yes) return `Only the person can send. Tell them what there is to try, and to type: cd ${project.root} && npx zwo beta`;
          const { api, base } = connect(this.run);
          const quiet = { ...this.run, out: new Out(true, { write: () => true }) };
          const version = await speaking(this.run, base, () =>
            sendBuilt(quiet, api, { project, built, channel: 'beta', notes: notes as string | undefined }),
          );
          return `The testers have ${version.release}. To invite somebody, the person types: npx zwo testers link`;
        },
      },
      {
        name: 'submit',
        title: 'What would be sent to the review',
        description:
          'Shows what would go to the review and the command for it. Only the person can send it: tell them what there is, and give them the command.',
        input: { type: 'object', properties: {} },
        looks: true,
        run: async () => {
          const { findings, project, built, report } = await this.found();
          const m = built.manifest!;
          const errors = findings.filter((f) => f.level === 'error');
          return [
            `${String(m.name)} ${String(m.release)} (${String(m.id)}), ${built.files.size} files, ${bytes(report.size, 'en')}.`,
            `It asks for: ${(m.permissions as string[] | undefined)?.join(', ') || 'nothing'}.`,
            errors.length
              ? `It would be refused:\n${errors.map((f) => findingOf(f, project)).join('\n')}`
              : `The person sends it with: cd ${project.root} && npx zwo submit`,
          ].join('\n');
        },
      },
    ];
  }

  private async opened(): Promise<{ project: Project; manifest: Manifest }> {
    this.project ??= openProject(rootOf(this.folder()) ?? this.folder(), '/', this.run.w);
    return { project: this.project, manifest: readManifest(this.project.manifest, this.project.root, this.run.w) };
  }
  private async found(how: { maps?: boolean } = {}) {
    const { project } = await this.opened();
    return findingsOf({ ...this.run, out: new Out(true, { write: () => true }), cwd: '/', args: [project.root] }, how);
  }
}
