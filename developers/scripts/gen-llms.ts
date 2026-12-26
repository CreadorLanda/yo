/**
 * Writes what a language model reads (#331), following llms.txt (https://llmstxt.org):
 *   static/llms.txt             what there is, and a link to every page in Markdown
 *   static/llms-full.txt        every English page, in the order of the sidebars, in one file
 *   static/llms-creations.txt   the half of it about creations
 *   static/llms-bots.txt        the half of it about bots
 *   static/md/…                 each page as plain Markdown, which llms.txt links to
 * Run after gen-api.ts, so the API reference is included. All of them are generated,
 * never edited.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';

import sidebars from '../sidebars';

const root = join(import.meta.dir, '..');
const site = (process.env.DEVELOPERS_URL ?? 'https://creadorlanda.github.io') + (process.env.DEVELOPERS_BASE_URL ?? '/yo/');

type Item = string | { type: string; label: string; items: Item[] };
type Section = { label: string; ids: string[] };
function sectionsOf(items: Item[]): Section[] {
  const out: Section[] = [{ label: 'Start', ids: [] }];
  for (const item of items) {
    if (typeof item === 'string') out[0].ids.push(item);
    else out.push({ label: item.label, ids: item.items as string[] });
  }
  return out;
}

const attribute = (tag: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(tag)?.[1];
/** What only a page with components can show, in words that Markdown has. The code is left as it is. */
function plain(body: string, id: string): string {
  const parts = body.split(/(^ *```[\s\S]*?^ *```$)/m).map((part, i) => {
    // What the test of the code needs to know is of no use to a reader.
    if (i % 2) return part.replace(/^( *```\w+)(.*)$/m, (_, open: string, more: string) => `${open}${attribute(more, 'title') ? ` title="${attribute(more, 'title')}"` : ''}`);
    return part
      .replace(/^ *\{\/\*[\s\S]*?\*\/\}\n?/gm, '')
      .replace(/ \{#[\w-]+\}$/gm, '')
      .replace(/^<TabItem ([^>]*)>$/gm, (_, tag: string) => `**${attribute(tag, 'label')}**`)
      .replace(/^<\/?(?:Tabs|TabItem|Phones|Seen)\b[^>]*>\n?/gm, '')
      .replace(/^<(?:Phone|Shot) ([^>]*)\/>$/gm, (_, tag: string) => `(Picture: ${attribute(tag, 'alt')})`)
      .replace(/^:::(\w+)\n([\s\S]*?)\n:::$/gm, '> $2')
      .replace(/\\([{}<|])/g, '$1')
      // A link to a page is one to its Markdown.
      .replace(/\]\((?!https?:|#|pathname:)([^)#]+?)(?:\.mdx?)?(#[^)]*)?\)/g, (_, to: string, at = '') => `](${site}md/${to.startsWith('/') ? to.slice(1).replace(/^(bots)?$/, 'intro') : posix.join(posix.dirname(id), to)}.md${at})`)
      .replaceAll('pathname:///', site);
  });
  return parts.join('').replace(/\n{3,}/g, '\n\n').trim();
}

function page(id: string) {
  const file = ['mdx', 'md'].map((ext) => join(root, 'docs', `${id}.${ext}`)).find(existsSync);
  if (!file) throw new Error(`There is no page ${id}`);
  const raw = readFileSync(file, 'utf8');
  const description = /^---\n[\s\S]*?^description: (.+)$[\s\S]*?\n---\n/m.exec(raw)?.[1];
  if (!description) throw new Error(`${id} needs a description in its front matter`);
  const text = raw.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/<!--[\s\S]*?-->\n?/g, '');
  const body = id.startsWith('creations/') ? plain(text, id) : text.trim();
  const title = (/^# (.+)$/m.exec(body)?.[1] ?? id).replaceAll('`', '');
  const summary = description.replace(/^'(.*)'$/, '$1').replace(/''/g, "'");
  return { id, title, summary, body };
}

const out = (file: string, text: string) => {
  mkdirSync(dirname(join(root, 'static', file)), { recursive: true });
  writeFileSync(join(root, 'static', file), text);
};
rmSync(join(root, 'static/md'), { recursive: true, force: true });

const HALVES = [
  {
    name: 'Creations',
    file: 'llms-creations.txt',
    items: sidebars.creations as Item[],
    about: [
      'Mods, web games, 3D worlds, themes and filters. They run on the phone of whoever wants them, inside the app, and need no server.',
      '',
      '- Begin with `npx zwo new <template> --name "…" --yes --no-open`; `npx zwo new --list` has the templates. Never begin from an empty folder.',
      '- See it with `npx zwo dev`; try it with `npx zwo test`; ask the server with `npx zwo check`. An agent has all of it as tools, with `npx zwo mcp`.',
      '- A 3D world is a game with no code: `rules` in the world file says who wins (`{ "wins": { "who": "first" } }`; also `most`, `fewest`, `last`, `longest`), and the kit does the count, the clock, the winner and the podium. Use it before writing any script. `world.rounds()` in code goes on from there.',
      '- A mod is TypeScript and JSX with `@zwosocial/mod`: no DOM, no Node, no `fetch` but the one of `@zwosocial/mod/net`. The app draws it.',
      '- A web game runs in a closed page: no network but the hosts of its manifest, no `localStorage`, no `eval`. `await zwo.ready()` comes first.',
      '- What several people see is in `chat.shared` (a mod), `room.set` (a game) or `world.set` (a 3D world), and never in a variable.',
      '- Ask for the fewest permissions. Nobody can read a chat. What is sent comes from a touch.',
      '- Every word that people read is in Portuguese and in English.',
      '- An agent does not send to the gallery: it gives the person the command `npx zwo submit`.',
    ],
  },
  {
    name: 'Bots',
    file: 'llms-bots.txt',
    items: sidebars.docs as Item[],
    about: [
      'Bots are participants with their own device keys: the server only carries ciphertext and the bot decrypts on its own machine. The TypeScript SDK (`@zwosocial/bot`) and the Go SDK (`github.com/CreadorLanda/yo/sdk/go`) do the encryption, so a bot is a few handlers.',
      '',
      '- Base URL `https://yo.alexandrelanda.com`; the Bot API is under `/api/bot/v1`, authenticated with `Authorization: Bot zsb_…`.',
      '- In groups a bot runs in privacy mode: it only receives commands, mentions, replies and clicks addressed to it. Full read (`messages.read.all`) is granted by an admin and announced to the group.',
      '- Never send plaintext: every message is a `soc1.` (pairwise) or `soc1g.` (group) envelope. Use the SDK.',
      '- Keep the token and the store file (`.zwosocial-bot.json`, holds the keys) secret; never log them or message contents.',
      '- Answer anything personal with a private reply (`replyPrivately`), and honour `user.data_deletion` within 30 days.',
      '- Limits: 600 requests a minute, 30 writes a minute per chat; the SDKs wait out `429`.',
    ],
  },
];

const index: string[] = [
  '# Zwo for developers',
  '',
  '> Zwo (ZwoSocial) is an end-to-end encrypted messenger. People make two kinds of things for it: creations, which run on the phone of whoever wants them (mods, web games, 3D worlds, themes, filters), and bots, which run on a computer of their own and answer in chats.',
  '',
  `Everything in one file: [llms-full.txt](${site}llms-full.txt). Only creations: [llms-creations.txt](${site}llms-creations.txt). Only bots: [llms-bots.txt](${site}llms-bots.txt).`,
  '',
];
const full: string[] = ['# Zwo for developers: full documentation', '', `Source: ${site}`, ''];
let pages = 0;
for (const half of HALVES) {
  const text = [`# ${half.name}`, '', ...half.about, ''];
  index.push(`## ${half.name}`, '', ...half.about, '');
  for (const s of sectionsOf(half.items)) {
    index.push(`### ${half.name}: ${s.label}`, '');
    for (const id of s.ids) {
      const p = page(id);
      pages++;
      out(`md/${id}.md`, p.body + '\n');
      index.push(`- [${p.title}](${site}md/${id}.md): ${p.summary}`);
      text.push(`<!-- ${id} -->`, '', p.body, '');
    }
    index.push('');
  }
  out(half.file, [`Source: ${site}`, '', ...text].join('\n'));
  full.push(...text);
}
index.push('## Optional', '', `- [OpenAPI spec](${site}openapi/bot-api.yaml): the Bot API as OpenAPI 3.1`, '');
out('llms.txt', index.join('\n'));
out('llms-full.txt', full.join('\n'));
console.log(`llms.txt: ${pages} pages`);
