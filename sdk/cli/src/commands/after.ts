import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { listOf, objectOf } from '../creations.ts';
import { openInBrowser } from '../editor.ts';
import { EXIT } from '../fail.ts';
import { Maps, readStack } from '../maps.ts';
import { columns, wrap } from '../out.ts';
import { openProject, rootOf, type Project } from '../project.ts';
import type { Run } from '../run.ts';
import { scratch } from '../scratch.ts';
import type { Step } from '../types.ts';
import { agoOf, longOf } from '../when.ts';
import { connect, creationOf, mineOf, speaking } from './with-account.ts';

const STEPS_SHOWN = 4;
const PICTURE_MOST = 8 * 1024 * 1024;

/** The maps that were kept when a version was sent from this folder (submit.ts), by the hash of the version. */
function mapsOf(project: Project | null, hash: string | undefined): Maps | null {
  const folder = project && hash && /^[0-9a-f]{64}$/.test(hash) ? path.join(scratch(project.root, 'sent'), hash) : null;
  if (!folder || !existsSync(folder)) return null;
  const maps = new Map(readdirSync(folder).map((f) => [f.replace(/\.map$/, '').replaceAll('__', '/'), readFileSync(path.join(folder, f), 'utf8')]));
  return new Maps(maps, path.relative(project!.root, project!.out).replaceAll('\\', '/') || '.');
}

/** What broke on the phones of others, with the place in the code as its author wrote it, when it was sent from here. */
export async function errors(run: Run): Promise<number> {
  const { out, w, args, cwd, lang } = run;
  const { ink } = out;
  const { api, base } = connect(run);
  const id = creationOf(run, args[0]);
  const project = rootOf(cwd) ? openProject(undefined, cwd, w) : null;
  const [raw, mine] = await speaking(run, base, () => Promise.all([api.get(`/creators/creations/${encodeURIComponent(id)}/errors`), mineOf(api, id)]));
  const kept = new Map<string, Maps | null>();
  const items = listOf(raw, 'errors').map((e) => {
    const build = String(e.build ?? '');
    const release = String(e.release ?? '');
    const hash = mine?.versions.find((v) => (build ? v.build === build : v.release === release))?.hash;
    if (!kept.has(hash ?? '')) kept.set(hash ?? '', mapsOf(project, hash));
    const maps = kept.get(hash ?? '') ?? null;
    const stack = String(e.stack ?? '');
    const steps: Step[] = maps ? maps.steps(stack) : readStack(stack).map((s) => ({ ...s, at: s.at.replace(/^.*\/[gm]\/[^/]+\/[^/]+\//, '') }));
    const devices = Array.isArray(e.devices) ? e.devices.map(String) : e.device ? [String(e.device)] : [];
    return { message: String(e.message ?? ''), count: Number(e.count) || 1, release, devices, firstAt: String(e.first_at ?? ''), lastAt: String(e.last_at ?? ''), steps, stack };
  });
  out.answer({ ok: true, items });
  if (!items.length) {
    out.say(`\n  ${ink.gold('◆')} ${w.after.noErrors}\n    ${wrap(w.after.noErrorsWhy, out.width - 6, '    ')}\n`);
    return EXIT.ok;
  }
  out.say();
  for (const e of items) {
    out.say(`  ${ink.red('✕')} ${ink.bold(wrap(e.message, out.width - 4, '    '))}`);
    out.say(`    ${ink.soft([w.after.times(e.count), e.release, ...e.devices.slice(0, 3), agoOf(e.lastAt, w, lang)].filter(Boolean).join(', '))}`);
    const own = e.steps.filter((s) => s.spot && !s.spot.file.includes('node_modules'));
    for (const s of (own.length ? own : e.steps).slice(0, STEPS_SHOWN)) {
      const at = s.spot ? `${s.spot.file}:${s.spot.line}` : `${s.at}:${s.line}:${s.column}`;
      out.say(`    ${s.spot ? ink.violet(at) : ink.soft(at)}${s.name ? `  ${ink.soft(s.name)}` : ''}`);
    }
    const [first] = own;
    const line = first?.spot?.around?.find((l) => l.line === first.spot!.line);
    if (line) out.say(`    ${ink.soft(String(line.line))}  ${line.text.trim()}`);
    out.say();
  }
  return EXIT.ok;
}

/** What the testers wrote. Their pictures are only for whoever made it, so they come here before they are opened. */
export async function feedback(run: Run): Promise<number> {
  const { out, w, args, flags, cwd, lang, me } = run;
  const { ink } = out;
  const { api, base } = connect(run);
  const id = creationOf(run, args[0]);
  const at = `/creators/creations/${encodeURIComponent(id)}/feedback`;
  const items = listOf(await speaking(run, base, () => api.get(at)), 'feedback').map((c) => {
    const by = objectOf(c.by);
    return {
      ...{ id: String(c.id ?? ''), username: String(by.username ?? c.username ?? ''), name: String(by.name ?? c.name ?? '') },
      ...{ text: String(c.text ?? ''), release: String(c.release ?? ''), device: String(c.device ?? ''), at: String(c.created_at ?? c.at ?? ''), picture: !!c.picture },
    };
  });
  out.answer({ ok: true, items });
  if (!items.length) {
    out.say(`\n  ${w.after.noFeedback}\n  ${ink.soft(wrap(w.after.noFeedbackWhy, out.width - 4, '  '))}\n`);
    return EXIT.ok;
  }
  out.say();
  for (const c of items) {
    out.say(`  ${ink.bold(c.name || `@${c.username}`)}  ${ink.soft([c.release, c.device, agoOf(c.at, w, lang), c.picture ? w.after.picture : ''].filter(Boolean).join(', '))}`);
    out.say(`  ${wrap(c.text, out.width - 4, '  ')}\n`);
  }
  const withPicture = items.filter((c) => c.picture && /^[\w-]{1,64}$/.test(c.id));
  if (!withPicture.length) return EXIT.ok;
  if (!flags.open) {
    out.say(`  ${w.after.pictures(ink.violet(`${me} feedback --open`))}\n`);
    return EXIT.ok;
  }
  const root = rootOf(cwd);
  const folder = root ? scratch(root, 'feedback') : mkdtempSync(path.join(tmpdir(), 'zwo-'));
  mkdirSync(folder, { recursive: true });
  const files = await speaking(run, base, () =>
    Promise.all(
      withPicture.slice(0, 20).map(async (c) => {
        const { type, data } = await api.bytes(`${at}/${c.id}/picture`, PICTURE_MOST);
        const kind = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' }[type.split(';')[0]] ?? 'jpg';
        const file = path.join(folder, `${c.id}.${kind}`);
        writeFileSync(file, data, { mode: 0o600 });
        return { file, c };
      }),
    ),
  );
  // One page with all of them, and beside each what was said.
  const page = path.join(folder, 'index.html');
  const plain = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const one = ({ file, c }: (typeof files)[number]) => `<figure><img src="${path.basename(file)}" alt=""><figcaption><b>${plain(c.name || c.username)}</b><p>${plain(c.text)}</p><small>${plain([c.release, c.device].filter(Boolean).join(', '))}</small></figcaption></figure>`;
  writeFileSync(
    page,
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${plain(id)}</title><style>:root{color-scheme:light dark}body{margin:32px;font:15px/22px system-ui;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:32px}figure{margin:0}img{width:100%;border-radius:14px}figcaption{padding-top:10px}p{margin:2px 0}small{opacity:.65}</style>${files.map(one).join('')}`,
  );
  openInBrowser(pathToFileURL(page).href);
  return EXIT.ok;
}

const BARS = '▁▁▂▃▄▅▆▇█';
/** How many people said yes to it: one number, and how it was on each day. */
export async function stats(run: Run): Promise<number> {
  const { out, w, args, flags } = run;
  const { ink } = out;
  const { api, base } = connect(run);
  const id = creationOf(run, args[0]);
  const days = Math.min(90, Math.max(1, Math.round((flags.days as number | undefined) ?? 30)));
  const raw = objectOf(await speaking(run, base, () => api.get(`/creators/creations/${encodeURIComponent(id)}/stats?days=${days}`)));
  const users = Number(raw.users) || 0;
  // Of each day there is how many said yes to it, or how many times the testers opened it.
  const listed = (Array.isArray(raw.days) ? raw.days : []).map(objectOf);
  const people = listed.some((d) => 'users' in d);
  const byDay = new Map(listed.map((d) => [String(d.day), Number(people ? d.users : d.opened) || 0]));
  const all = Array.from({ length: days }, (_, i) => {
    const day = new Date(Date.now() - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return { day, [people ? 'users' : 'opened']: byDay.get(day) ?? 0 };
  });
  const versions = (Array.isArray(raw.versions) ? raw.versions : []).map(objectOf).map((v) => ({
    ...{ release: String(v.release ?? ''), testers: Number(v.testers) || 0, opened: Number(v.opened) || 0, seconds: Number(v.seconds) || 0 },
    ...{ fps: typeof v.fps === 'number' ? Math.round(v.fps) : null, errors: Number(v.errors) || 0 },
  }));
  out.answer({ ok: true, id, users, days: all, versions });
  out.say(`\n  ${ink.bold(w.after.users(users))}  ${ink.soft(w.after.usersWhy)}`);
  const counts = all.map((d) => byDay.get(d.day) ?? 0);
  const [most, sum] = [Math.max(...counts), counts.reduce((n, c) => n + c, 0)];
  if (most) {
    const line = counts.map((n) => (n ? BARS[Math.max(1, Math.round((n / most) * 8))] : '▁')).join('');
    out.say(`\n  ${ink.gold(line)}\n  ${ink.soft(people ? w.after.inDays(sum, days) : w.after.openedInDays(sum, days))}`);
  }
  const tried = versions.filter((v) => v.opened);
  if (tried.length) {
    out.say();
    const rows = tried.slice(0, 10).map((v) => [v.release, w.status.testers(v.testers), `${w.testers.opened(v.opened, longOf(v.seconds))}`, v.fps === null ? '' : w.testers.fps(v.fps), v.errors ? ink.red(w.after.errorsOf(v.errors)) : '']);
    for (const line of columns(rows)) out.say(`  ${line}`);
  }
  out.say();
  return EXIT.ok;
}
