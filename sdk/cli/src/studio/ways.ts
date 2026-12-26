import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { accountOn, forgetAccount } from '../account.ts';
import { Api, failOf, Refused, Unreached } from '../api.ts';
import { builderOf, type Built } from '../build.ts';
import { Checker } from '../check.ts';
import { after, byRelease, highestOf, objectOf, publicOf } from '../creations.ts';
import { EXIT, Fail } from '../fail.ts';
import { treeHash } from '../files.ts';
import { editJson } from '../json.ts';
import { wordsOf, type Lang } from '../lang.ts';
import { Maps } from '../maps.ts';
import type { Project } from '../project.ts';
import { Changed, NotTaken, send } from '../send.ts';
import { keepMaps, memoryOf } from '../sent.ts';
import { computerName, logIn, mineOf, teamOn, whoIs } from '../server.ts';
import type { Sending } from '../types.ts';
import { looksWhy, wayOf, whyWords } from '../way.ts';
import { dayOf } from '../when.ts';
import type { Actions, Host } from './host.ts';
import type { Device, DeviceSaid } from './protocol.ts';

const LEVELS = ['debug', 'log', 'info', 'warn', 'error'];
const RELEASE = /^\d{1,4}(\.\d{1,4}){2}$/;
const TELLS_EVERY = 90;
const MAPS_KEPT = 6;

type Session = { id: string; api: Api; over: AbortController; stopHearing: () => void };

/**
 * The two ways out of the Studio, a real phone and the gallery, and the account
 * that both of them need. What goes is what people would get, small and checked,
 * and not what the phones on the screen are running.
 */
export class Ways {
  private asking: AbortController | null = null;
  private session: Session | null = null;
  private pushing: Promise<void> | null = null;
  private again = false;
  private readonly maps = new Map<string, Maps>();

  constructor(
    private readonly o: {
      api: string;
      host: Host;
      project: () => Project;
      /** Called each time that something was saved and builds. */
      saved: (ear: () => void) => () => void;
    },
  ) {}

  /** What a phone says of a version that was sent from here is told in the lines of its author. */
  mapsOf(folder: string): Maps | undefined {
    return this.maps.get(folder);
  }

  private langOf(given: Record<string, unknown>): Lang {
    return given.lang === 'en' ? 'en' : 'pt';
  }
  private async built(lang: Lang): Promise<{ project: Project; built: Built }> {
    const w = wordsOf(lang);
    const project = this.o.project();
    const builder = builderOf(project, { maps: true }, w);
    try {
      const built = await builder.build();
      const wrong = built.problems.filter((p) => p.level === 'error');
      if (wrong.length || !built.manifest) throw new Fail('build', w.build.failed(wrong.length));
      return { project, built };
    } finally {
      await builder.close();
    }
  }
  private async speaking<T>(lang: Lang, f: () => Promise<T>): Promise<T> {
    try {
      return await f();
    } catch (e) {
      if (e instanceof Refused && e.status === 401) this.forget();
      if (e instanceof Refused || e instanceof Unreached) throw failOf(e, this.o.api, wordsOf(lang));
      throw e;
    }
  }

  // ---- the account

  private forget(): void {
    if (!process.env.ZWO_TOKEN) forgetAccount(this.o.api);
    this.o.host.patch({ account: null });
  }
  /** The account of this computer. Without one, the page shows a code and this waits for the person to say yes on their phone. */
  private async account(lang: Lang): Promise<Api> {
    const { api: base, host } = this.o;
    const was = accountOn(base);
    if (was) {
      const api = new Api(base, was.token);
      const who = await whoIs(api).catch((e: unknown) => {
        if (e instanceof Refused && e.status === 401) return null;
        throw e;
      });
      if (who) {
        host.patch({ account: { handle: who.handle, name: who.name } });
        return api;
      }
      this.forget();
    }
    this.asking?.abort();
    const asking = new AbortController();
    this.asking = asking;
    try {
      const who = await logIn(base, computerName(), {
        signal: asking.signal,
        shown: ({ code, link, seconds }) => host.patch({ login: { code, link, until: Date.now() + seconds * 1000 } }),
      });
      host.patch({ account: { handle: who.handle, name: who.name } });
      return new Api(base, accountOn(base)!.token);
    } catch (e) {
      const w = wordsOf(lang);
      if (e instanceof Refused && e.word === 'denied') throw new Fail('denied', w.login.denied, { code: EXIT.account });
      if (e instanceof Refused && e.word === 'expired')
        throw new Fail(asking.signal.aborted ? 'stopped' : 'expired', w.login.late, { code: EXIT.account });
      throw e;
    } finally {
      if (this.asking === asking) {
        this.asking = null;
        host.patch({ login: null });
      }
    }
  }

  // ---- the real phone

  private device(more: Partial<Device>): void {
    const was = this.o.host.state.device ?? { step: 'opens', link: '', seen: false, turn: 0 };
    this.o.host.patch({ device: { ...was, ...more } });
  }
  private async openPhone(lang: Lang): Promise<void> {
    if (this.session) return;
    const api = await this.account(lang);
    this.device({ step: 'opens', why: undefined });
    try {
      await this.speaking(lang, async () => {
        const { built } = await this.built(lang);
        const said = objectOf(await api.post('/creators/dev', { kind: built.kind, name: String(built.manifest!.name).slice(0, 40) }));
        const id = String(said.session);
        const over = new AbortController();
        this.session = { id, api, over, stopHearing: this.o.saved(() => void this.push(lang)) };
        this.device({ link: String(said.link), seen: false, turn: 0 });
        void api
          .listen(`/creators/dev/${id}/events`, (event, data) => this.hear(event, data), over.signal)
          .catch(() => this.session?.id === id && this.closePhone());
      });
    } catch (e) {
      this.device({ step: 'broke', why: [(e as Error).message, (e as Fail).why].filter(Boolean).join(' ') });
      throw e;
    }
    await this.push(lang);
  }
  /** What is there now goes to the phone. What is saved meanwhile goes after it, and only the last of it. */
  private push(lang: Lang): Promise<void> {
    if (this.pushing) {
      this.again = true;
      return this.pushing;
    }
    this.pushing = (async () => {
      do {
        this.again = false;
        await this.pushOnce(lang);
      } while (this.again && this.session);
    })().finally(() => (this.pushing = null));
    return this.pushing;
  }
  private async pushOnce(lang: Lang): Promise<void> {
    const { session } = this;
    if (!session) return;
    const w = wordsOf(lang);
    try {
      const { project, built } = await this.built(lang);
      const hash = treeHash(built.files.values());
      this.maps.set(`device:${hash}`, new Maps(built.maps, path.relative(project.root, project.out).replaceAll('\\', '/') || '.'));
      for (const old of [...this.maps.keys()].slice(0, -MAPS_KEPT)) this.maps.delete(old);
      this.device({ step: 'sends', why: undefined });
      await send(session.api, built.files, { creation: String(built.manifest!.id), channel: 'dev', session: session.id, told: this.teller() });
      if (this.session !== session) return;
      this.device({ step: 'ready', turn: (this.o.host.state.device?.turn ?? 0) + 1 });
    } catch (e) {
      if (this.session !== session) return;
      // Something that does not build is told over the phones here, and the real one keeps the last that did.
      if (e instanceof Fail && e.id === 'build') return this.device({ step: 'ready' });
      const why =
        e instanceof NotTaken ? (e.findings.find((f) => f.level === 'error')?.message[lang] ?? w.send.refused) : failOf(e, this.o.api, w).message;
      this.device({ step: 'broke', why });
    } finally {
      this.o.host.patch({ sending: null });
    }
  }
  private hear(event: string, data: unknown): void {
    if (event === 'closed') return this.closePhone();
    if (event === 'seen') return this.device({ seen: true });
    if (event !== 'log') return;
    const m = objectOf(data);
    const number = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    const stack = typeof m.stack === 'string' ? m.stack : '';
    const hash = /\/[gm]\/[^/\s]+\/([0-9a-f]{64})/.exec(stack)?.[1];
    const said: DeviceSaid | null =
      m.type === 'frames'
        ? {
            kind: 'frames',
            fps: Math.round(number(m.fps)),
            worst: number(m.worst),
            long: number(m.long),
            ...(m.memory ? { memory: number(m.memory) } : {}),
          }
        : m.type === 'log'
          ? {
              kind: 'line',
              level: (LEVELS.includes(m.level as string) ? m.level : 'log') as 'log',
              text: String(m.text ?? '').slice(0, 4096),
              ...(stack ? { stack, folder: `device:${hash ?? ''}` } : {}),
            }
          : null;
    if (!said) return;
    if (!this.o.host.state.device?.seen) this.device({ seen: true });
    this.o.host.say({ type: 'device', said });
  }
  private closePhone(): void {
    const { session } = this;
    this.session = null;
    session?.over.abort();
    session?.stopHearing();
    this.o.host.patch({ device: null, sending: null });
  }

  // ---- the gallery

  /** Told a few times a second: more than that nobody sees. */
  private teller(): (s: Sending) => void {
    let last = 0;
    let step = '';
    return (s) => {
      const now = Date.now();
      if (s.step === step && now - last < TELLS_EVERY && s.sent < s.total) return;
      [last, step] = [now, s.step];
      this.o.host.patch({ sending: { ...s } });
    };
  }
  /** What there is to know before it is sent: whose account, what is there already, and who will look at it. */
  private async about(lang: Lang) {
    const w = wordsOf(lang);
    const api = await this.account(lang);
    return this.speaking(lang, async () => {
      const { built } = await this.built(lang);
      const m = built.manifest!;
      const [who, mine] = await Promise.all([whoIs(api), mineOf(api, String(m.id))]);
      const highest = highestOf(mine);
      const release = String(m.release);
      const is = publicOf(mine);
      return {
        release,
        /** The number it has to have, when its own was already used. */
        next: highest && byRelease(release, highest.release) <= 0 ? after(highest.release) : null,
        was: is ? { release: is.release, permissions: is.permissions, network: is.network } : null,
        why: whyWords(looksWhy(m, mine, who.strikes), mine, w),
        testers: mine?.counts.testers ?? 0,
        size: [...built.files.values()].reduce((n, f) => n + f.size, 0),
      };
    });
  }
  private async sendIt(given: Record<string, unknown>) {
    const lang = this.langOf(given);
    const w = wordsOf(lang);
    const channel = given.channel === 'beta' ? 'beta' : 'public';
    const api = await this.account(lang);
    const { manifest } = this.o.project();
    if (typeof given.release === 'string' && RELEASE.test(given.release)) {
      const text = readFileSync(manifest, 'utf8');
      const next = editJson(text, ['release'], given.release);
      if (next !== text) writeFileSync(manifest, next);
    }
    return this.speaking(lang, async () => {
      const { project, built } = await this.built(lang);
      const checker = new Checker();
      const { findings } = await checker.check(built.kind, built.files, { team: await teamOn(this.o.api, built.manifest?.id), public: channel === 'public' }).finally(() => checker.close());
      if (findings.some((f) => f.level === 'error')) throw new Fail('findings', w.send.needs);
      try {
        const { version } = await send(api, built.files, {
          ...{ creation: String(built.manifest!.id), channel, memory: memoryOf(project.root), told: this.teller() },
          notes: typeof given.notes === 'string' && given.notes.trim() ? given.notes.trim().slice(0, 1000) : undefined,
        });
        keepMaps(project, built);
        return { release: version.release, state: version.state, way: wayOf(version, w, lang) };
      } catch (e) {
        if (e instanceof NotTaken) throw new Fail('refused', w.send.refused, { why: e.findings.find((f) => f.level === 'error')?.message[lang] });
        if (e instanceof Changed) throw new Fail('changed', w.send.changed(e.path), { why: w.send.changedWhy });
        throw e;
      } finally {
        this.o.host.patch({ sending: null });
      }
    });
  }
  /** A link that lets a few people try what was sent to the testers. */
  private async invite(lang: Lang) {
    const api = await this.account(lang);
    return this.speaking(lang, async () => {
      const { built } = await this.built(lang);
      const it = objectOf(await api.post(`/creators/creations/${encodeURIComponent(String(built.manifest!.id))}/invites`));
      return { link: String(it.link), words: wordsOf(lang).testers.link(Number(it.uses) || 1, dayOf(String(it.expires_at), lang)) };
    });
  }

  actions(): Actions {
    return {
      phone: async (given) => void (await this.openPhone(this.langOf(given))),
      'phone-stop': async () => {
        const { session } = this;
        this.closePhone();
        await session?.api.ask('DELETE', `/creators/dev/${session.id}`).catch(() => {});
      },
      'login-stop': () => void this.asking?.abort(),
      about: (given) => this.about(this.langOf(given)),
      send: (given) => this.sendIt(given),
      invite: (given) => this.invite(this.langOf(given)),
    };
  }

  async close(): Promise<void> {
    this.asking?.abort();
    const { session } = this;
    this.closePhone();
    // A phone that is still on it goes back by itself. Nobody waits for a server that does not answer.
    if (session)
      await Promise.race([session.api.ask('DELETE', `/creators/dev/${session.id}`).catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
  }
}
