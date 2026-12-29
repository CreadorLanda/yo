/**
 * Uses the app on a phone that is running, as a person would, and keeps what it saw in e2e-out/.
 *
 *   node mobile/e2e/run.mjs android app.apk     the emulator that adb sees
 *   node mobile/e2e/run.mjs iphone  App.app     an iPhone simulator, which it opens
 *
 * The server is already up (server.sh), and Maestro is installed. What is on the screen is also
 * written in the log, small, because a picture in a file of a run is far from whoever reads the log.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { Computer, sleep } from './computer.mjs';
import { account, reviewer, sql } from './team.mjs';

const [kind, app] = process.argv.slice(2);
const here = import.meta.dirname;
const out = path.resolve(process.env.E2E_OUT ?? path.join(here, '../../e2e-out'));
mkdirSync(out, { recursive: true });
const sh = (cmd, args, options = {}) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], ...options }).trim();

let device = [];
if (kind === 'android') {
  // Whoever asks for less movement has a ground that stands still, and an emulator with no card has its processor back.
  for (const what of ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale']) sh('adb', ['shell', 'settings', 'put', 'global', what, '0']);
  // A quarter of the points, on a screen of the same size: with every one of them, a world in 3D leaves nothing for the tool that taps.
  sh('adb', ['shell', 'wm', 'size', '540x1200']);
  sh('adb', ['shell', 'wm', 'density', '210']);
  fresh();
  sh('adb', ['reverse', 'tcp:8080', 'tcp:8080']);
} else {
  const list = JSON.parse(sh('xcrun', ['simctl', 'list', 'devices', 'available', '-j'])).devices;
  const phone = Object.entries(list).filter(([os]) => os.includes('iOS')).flatMap(([, d]) => d).findLast((d) => /^iPhone \d+( Pro)?$/.test(d.name));
  console.log(`On ${phone.name}`);
  spawnSync('xcrun', ['simctl', 'boot', phone.udid]);
  sh('xcrun', ['simctl', 'bootstatus', phone.udid]);
  spawnSync('xcrun', ['simctl', 'spawn', phone.udid, 'defaults', 'write', 'com.apple.Accessibility', 'ReduceMotionEnabled', '-bool', 'YES']);
  device = ['--device', phone.udid];
  fresh();
}

/**
 * The steps, as this phone can follow them. The Mac of the CI has three processors for the simulator, the app and whoever
 * taps, and one look at the screen takes it most of a minute: there each wait is four times what it is on an Android.
 */
const flows = path.join(out, 'flows');
cpSync(path.join(here, 'flows'), flows, { recursive: true });
for (const file of readdirSync(flows)) {
  const it = path.join(flows, file);
  const steps = readFileSync(it, 'utf8').replaceAll('../../assets', path.join(here, '../assets'));
  writeFileSync(it, kind === 'android' ? steps : steps.replace(/timeout: (\d+)/g, (_, ms) => `timeout: ${ms * 4}`));
}

/** An app that nobody has opened yet, and that may use what it asks for. On an iPhone the tool that taps gets stuck when it does this by itself. */
function fresh() {
  if (kind === 'android') {
    spawnSync('adb', ['uninstall', 'app.yo.messenger']);
    return void sh('adb', ['install', '-g', app]);
  }
  const { 1: udid } = device;
  spawnSync('xcrun', ['simctl', 'terminate', udid, 'app.yo.messenger']);
  spawnSync('xcrun', ['simctl', 'uninstall', udid, 'app.yo.messenger']);
  // What an app keeps there stays when it goes.
  spawnSync('xcrun', ['simctl', 'keychain', udid, 'reset']);
  sh('xcrun', ['simctl', 'install', udid, app]);
  sh('xcrun', ['simctl', 'privacy', udid, 'grant', 'all', 'app.yo.messenger']);
}

// What the phone writes, for when something goes wrong.
const log =
  kind === 'android'
    ? spawn('sh', ['-c', `adb logcat -v time ReactNative:V ReactNativeJS:V chromium:V cr_AwContents:V ActivityManager:I lowmemorykiller:V AndroidRuntime:E libc:F DEBUG:F '*:S' > ${out}/phone.log`])
    : spawn('sh', ['-c', `xcrun simctl spawn booted log stream --level error --predicate 'process == "ZwoSocial"' > ${out}/phone.log`]);

const shown = new Set();
/** Puts the pictures that are new in the log, 300 points wide. */
function show() {
  for (const file of readdirSync(out).filter((f) => f.endsWith('.png') && !shown.has(f)).sort()) {
    shown.add(file);
    const [from, to] = [path.join(out, file), path.join(out, `${file}.jpg`)];
    if (kind === 'android') spawnSync('convert', [from, '-resize', '300x', '-quality', '55', to]);
    else spawnSync('sips', ['--resampleWidth', '300', '-s', 'format', 'jpeg', '-s', 'formatOptions', '45', from, '--out', to]);
    if (!existsSync(to)) console.log(`${file} could not be made small`);
    else console.log(`::group::${file}\nPICTURE ${file} ${readFileSync(to).toString('base64')}\n::endgroup::`);
  }
}

const someone = () => {
  const number = `9${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
  return { PHONE: number, NAME: 'Yara Neto', USERNAME: `yara_${number.slice(-6)}` };
};
let person = someone();
/** Closed and opened again, on its first screen. A 3D game that stays open leaves nothing of a phone with no graphics card for the tool that taps, and it does not even start. */
function reopened() {
  if (kind === 'android') {
    spawnSync('adb', ['shell', 'am', 'force-stop', 'app.yo.messenger']);
    spawnSync('adb', ['shell', 'monkey', '-p', 'app.yo.messenger', '-c', 'android.intent.category.LAUNCHER', '1']);
  } else {
    spawnSync('xcrun', ['simctl', 'terminate', 'booted', 'app.yo.messenger']);
    spawnSync('xcrun', ['simctl', 'launch', 'booted', 'app.yo.messenger']);
  }
  // A link that comes before the app is in goes to the first screen, and not where it says.
  spawnSync('sleep', ['30']);
}
/** One flow, from the outside. An emulator with no graphics card is slow, and now and then too slow: it is tried again. */
function flow(name, given = {}) {
  const file = path.join(flows, `${name}.yaml`);
  const run = () => {
    const values = Object.entries({ ...person, ...given }).flatMap(([k, v]) => ['-e', `${k}=${v}`]);
    const ok = spawnSync('maestro', [...device, 'test', ...values, file], { stdio: 'inherit', cwd: out, timeout: 40 * 60_000 }).status === 0;
    snap(ok ? name : `${name}-failed-${Date.now() % 1e5}`);
    show();
    return ok;
  };
  if (run()) return console.log(`ok   ${name}`);
  console.log(`${name}: once more`);
  if (name === '01-sign-in') {
    person = someone();
    fresh();
  } else reopened();
  if (run()) return console.log(`ok   ${name}, the second time`);
  // On an iPhone what Apple puts in the app for whoever taps falls now and then, and takes the app with it.
  if (kind !== 'android') {
    if (name !== '01-sign-in') reopened();
    if (run()) return console.log(`ok   ${name}, the third time`);
  }
  throw new Error(name);
}
function snap(name) {
  const to = path.join(out, `${name}.png`);
  if (kind === 'android') writeFileSync(to, spawnSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }).stdout ?? '');
  else spawnSync('xcrun', ['simctl', 'io', 'booted', 'screenshot', to]);
}

/** What the tool that taps wrote about the last flow. */
function tapped() {
  const folder = path.join(homedir(), '.maestro/tests');
  const last = existsSync(folder) && readdirSync(folder).sort().at(-1);
  const file = last && path.join(folder, last, 'maestro.log');
  if (file && existsSync(file)) console.log(`::group::${last}\n${readFileSync(file, 'utf8').split('\n').map((l) => l.slice(0, 300)).slice(-60).join('\n')}\n::endgroup::`);
}
/** What an iPhone wrote about each time that the app fell. An Android says it in its log. */
function falls() {
  const folder = path.join(homedir(), 'Library/Logs/DiagnosticReports');
  if (kind === 'android' || !existsSync(folder)) return;
  for (const file of readdirSync(folder).filter((f) => f.startsWith('ZwoSocial') && f.endsWith('.ips')).slice(0, 2)) {
    const [, ...rest] = readFileSync(path.join(folder, file), 'utf8').split('\n');
    const it = JSON.parse(rest.join('\n'));
    const frames = (list = []) => list.slice(0, 30).map((f) => `  ${it.usedImages[f.imageIndex]?.name} ${f.symbol ?? f.imageOffset} ${f.sourceFile ? `${f.sourceFile}:${f.sourceLine}` : ''}`).join('\n');
    console.log(`::group::${file}\n${JSON.stringify({ why: it.exception, end: it.termination, said: it.asi })}\n${frames(it.lastExceptionBacktrace)}\n--\n${frames(it.threads?.find((t) => t.triggered)?.frames)}\n::endgroup::`);
  }
}
/** The bar of an iPhone while a finger goes along it: the look of the glass is only there on the way. */
function glides() {
  if (kind === 'android') return;
  const many = spawn('sh', ['-c', `for i in $(seq -w 1 90); do xcrun simctl io booted screenshot ${out}/15-way-$i.png >/dev/null 2>&1; sleep 0.6; done`], { detached: true });
  flow('15-bar');
  process.kill(-many.pid);
}
/** Opened once by itself: when an app falls right there, that is better known now than after three tries of everything else. */
async function opens() {
  if (kind === 'android') return;
  const words = path.join(out, 'opens.log');
  const it = spawn('sh', ['-c', `xcrun simctl launch --console-pty --terminate-running-process booted app.yo.messenger > ${words} 2>&1`]);
  let over = false;
  it.on('exit', () => (over = true));
  for (let i = 0; i < 30 && !over; i++) await sleep(1000);
  snap('00-opens');
  show();
  if (!over) return void it.kill();
  await sleep(5000);
  throw new Error(`The app fell when it was opened:\n${readFileSync(words, 'utf8').slice(-4000)}`);
}

const API = 'http://localhost:8080';
/** Everything that somebody does who makes things for Zwo, from the first line on their computer to the phone of whoever installs it. */
async function making() {
  flow('02-developer');
  // One of the team may use the ids of the team, and our own mods have one.
  const [me, name] = sql('select id, username from users order by created_at desc limit 1').split('|');
  console.log(`     on the phone: ${name}`);
  sql(`update users set staff_role = 'owner' where id = '${me}'`);
  const team = await reviewer(API);
  const kiala = await account(API, 'Kiala', `kiala_${Date.now() % 1e6}`);
  const made = await kiala.call('POST', '/api/chats', { peer_user_id: me });
  const chat = made.chat_id ?? made.chat?.id;
  sql(`update chats set status = 'active' where id = '${chat}'`);

  const desk = new Computer(path.join(out, 'computer'), API);
  const { code, done } = await desk.login('Desk');
  flow('03-computer', { CODE: code, ALOUD: [...code].join(' ') });
  await done;

  // A game goes to this phone while it is being written, and changes on it each time that it is saved.
  desk.zwo(['new', 'canvas', '--in', 'kites', '--name', 'Kites', '--id', 'ao.exemplo.kites', '--yes', '--no-open']);
  const kites = path.join(desk.desk, 'kites');
  const studio = await desk.studio(kites);
  await studio.press('phone');
  const { device } = await studio.until('The game did not get to the phone', (now) => now.device?.step === 'ready');
  flow('04-on-this-phone', { SESSION: device.link.split('/').at(-1) });
  await studio.until('The phone never opened it', (now) => now.device?.seen);
  const main = path.join(kites, 'src/main.ts');
  writeFileSync(main, readFileSync(main, 'utf8').replace('Let go to fly. Hold to catch a kite.', 'Changed on the computer.'));
  await studio.until('What was saved did not get to the phone', (now) => now.device?.turn > device.turn);
  await sleep(6000);
  snap('04-saved-again');
  show();
  await studio.close();
  console.log('ok   04, and saved again');

  desk.zwo(['mod', 'new', 'mod-message', '--in', 'wave', '--name', 'Wave', '--id', 'ao.exemplo.wave', '--yes', '--no-open']);
  desk.zwo(['submit', '--yes'], path.join(desk.desk, 'wave'));
  desk.zwo(['submit', '--yes'], kites);
  desk.zwo(['submit', '--yes'], path.join(here, '../../mods/pares'));
  desk.zwo(['new', 'theme', '--in', 'tint', '--name', 'Tint', '--id', 'ao.exemplo.tint', '--yes', '--no-open']);
  desk.zwo(['submit', '--yes'], path.join(desk.desk, 'tint'));
  desk.zwo(['new', 'filter-lut', '--in', 'glow', '--name', 'Glow', '--id', 'ao.exemplo.glow', '--yes', '--no-open']);
  desk.zwo(['submit', '--yes'], path.join(desk.desk, 'glow'));
  desk.zwo(['new', 'world', '--in', 'isle', '--name', 'Isle', '--id', 'ao.exemplo.isle', '--yes', '--no-open']);
  desk.zwo(['submit', '--yes'], path.join(desk.desk, 'isle'));
  console.log(`     approved: ${(await team.approve()).join(', ')}`);

  flow('05-install', { ID: 'ao.exemplo.wave' });
  flow('06-message', { CHAT: chat });
  flow('05-install', { ID: 'zwo.pares' });
  flow('07-canvas', { CHAT: chat });
  flow('08-game', { ID: 'ao.exemplo.kites' });
  reopened();
  flow('08-game', { ID: 'trumuno' });
  reopened();
  flow('08-game', { ID: 'ao.exemplo.isle' });
  reopened();
  flow('10-theme', { ID: 'ao.exemplo.tint', CHAT: chat });

  // `NAME` is that of the person in every other flow, and here it is that of the filter.
  const newest = () => sql(`select m.storage_path from stories s join media_objects m on s.media_url like '%' || m.id || '%' where s.author_id = '${me}' order by s.created_at desc limit 1`);
  const before = newest();
  flow('11-filter', { ID: 'ao.exemplo.glow', NAME: 'Glow' });
  for (let i = 0; i < 60 && newest() === before; i++) await sleep(1000);
  if (newest() === before) throw new Error('The photo with the filter never got to the server');
  const sent = path.join(out, 'media', newest());
  if (kind === 'android') sh('convert', [sent, path.join(out, '11-sent.png')]);
  else sh('sips', ['-s', 'format', 'png', sent, '--out', path.join(out, '11-sent.png')]);
  show();
  console.log('ok   11, and the photo that was sent is on the server');
  // The simulator of an iPhone has no camera.
  if (kind === 'android') flow('12-film');

  await team.stop('ao.exemplo.wave', 'For the proof.');
  flow('09-off');
}

let bad = 0;
try {
  await opens();
  flow('01-sign-in');
  for (const id of ['tombo', 'trumuno', 'leba']) {
    reopened();
    try { flow('08-game', { ID: id }); } catch { console.log(`NAO ABRE ${id}`); }
    for (let i = 0; i < 4; i++) { spawnSync('sleep', ['8']); snap(`x-${id}-${i}`); }
    show();
  }
  throw new Error('fim do teste');
} catch (e) {
  bad = 1;
  console.log(`FAIL ${e.stack}${e.cause ? `\nbecause: ${e.cause.stack ?? e.cause}` : ''}`);
  falls();
  tapped();
  if (kind === 'android') writeFileSync(path.join(out, 'screen.xml'), spawnSync('adb', ['exec-out', 'uiautomator', 'dump', '/dev/tty']).stdout ?? '');
  console.log(`::group::the last of the phone\n${readFileSync(path.join(out, 'phone.log'), 'utf8').split('\n').slice(-400).join('\n')}\n::endgroup::`);
}
log.kill();
process.exit(bad);
