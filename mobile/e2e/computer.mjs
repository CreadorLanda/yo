/** The computer of whoever makes things: the real `zwo`, with a home of its own. */
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const CLI = path.join(ROOT, 'sdk/cli/dist/zwo.mjs');
const COLOURS = new RegExp(`${String.fromCharCode(27)}\\[[0-9;?]*[a-zA-Z]`, 'g');
const plain = (words) => words.replace(COLOURS, '');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Computer {
  constructor(folder, api) {
    rmSync(folder, { recursive: true, force: true });
    this.desk = path.join(folder, 'desk');
    mkdirSync(this.desk, { recursive: true });
    this.env = { ...process.env, HOME: folder, XDG_CONFIG_HOME: path.join(folder, '.config'), ZWO_API: api, CI: '1' };
  }

  /** One command, to its end. */
  zwo(args, where = this.desk) {
    try {
      const said = plain(execFileSync('node', [CLI, ...args, '--lang', 'en'], { cwd: where, env: this.env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
      console.log(`     zwo ${args.join(' ')}`);
      return said;
    } catch (e) {
      throw new Error(`zwo ${args.join(' ')} ended with ${e.status}:\n${plain(`${e.stdout}${e.stderr}`)}`);
    }
  }

  /** Asks to be let in. `code` is what the phone has to see, and `done` is over once it said yes. */
  async login(name) {
    const it = spawn('node', [CLI, 'login', '--name', name, '--lang', 'en'], { env: this.env });
    let said = '';
    for (const pipe of [it.stdout, it.stderr]) pipe.on('data', (words) => (said += plain(String(words))));
    const done = new Promise((yes, no) => it.on('exit', (how) => (how === 0 ? yes(said) : no(new Error(`zwo login ended with ${how}:\n${said}`)))));
    done.catch(() => {});
    for (let i = 0; i < 100; i++, await sleep(200)) {
      const code = /\b[2-9A-Z]{4}-[2-9A-Z]{4}\b/.exec(said)?.[0];
      if (code) return { code, done };
    }
    it.kill();
    throw new Error(`zwo login gave no code:\n${said}`);
  }

  /** The Studio of a project, with nobody in front of it. */
  async studio(project) {
    const it = spawn('node', [CLI, 'dev', '--no-open', '--lang', 'en'], { cwd: project, env: this.env });
    let said = '';
    for (const pipe of [it.stdout, it.stderr]) pipe.on('data', (words) => (said += plain(String(words))));
    let url;
    for (let i = 0; i < 100 && !url; i++, await sleep(200)) url = /http:\/\/[^\s]+/.exec(said)?.[0];
    if (!url) throw new Error(`zwo dev did not open:\n${said}`);
    const { origin } = new URL(url);
    /** While a phone is being used nothing else runs here, so a line that was kept may have been closed long ago. */
    const ask = (...it) => fetch(...it).catch(() => sleep(300).then(() => fetch(...it)));
    /** What a button of the page of the Studio does. */
    const press = async (name, given = {}) => {
      const res = await ask(`${origin}/do/${name}`, { method: 'POST', headers: { 'x-zwo': 'studio', origin }, body: JSON.stringify({ lang: 'en', ...given }) });
      const body = await res.json();
      if (!res.ok) throw new Error(`${name} in the Studio: ${JSON.stringify(body)}`);
      return body;
    };
    /** Everything that the page would know now. */
    const state = async () => {
      const over = new AbortController();
      const res = await ask(`${origin}/events`, { signal: over.signal });
      let words = '';
      try {
        for await (const part of res.body.pipeThrough(new TextDecoderStream())) {
          words += part;
          const all = /event: all\ndata: (.*)\n\n/.exec(words);
          if (all) return JSON.parse(all[1]);
        }
      } finally {
        over.abort();
      }
      throw new Error('The Studio said nothing.');
    };
    const until = async (what, ready, seconds = 60) => {
      for (let i = 0; i < seconds * 2; i++, await sleep(500)) {
        const now = await state();
        if (ready(now)) return now;
      }
      throw new Error(`${what}: ${JSON.stringify((await state()).device)}`);
    };
    return { press, state, until, close: () => new Promise((r) => (it.on('exit', r), it.kill('SIGINT'))) };
  }
}
