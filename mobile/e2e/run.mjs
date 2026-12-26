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
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [kind, app] = process.argv.slice(2);
const here = import.meta.dirname;
const out = path.resolve(process.env.E2E_OUT ?? path.join(here, '../../e2e-out'));
mkdirSync(out, { recursive: true });
const sh = (cmd, args, options = {}) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], ...options }).trim();

let device = [];
if (kind === 'android') {
  sh('adb', ['install', '-r', '-g', app]);
  sh('adb', ['reverse', 'tcp:8080', 'tcp:8080']);
} else {
  const list = JSON.parse(sh('xcrun', ['simctl', 'list', 'devices', 'available', '-j'])).devices;
  const phone = Object.entries(list).filter(([os]) => os.includes('iOS')).flatMap(([, d]) => d).findLast((d) => /^iPhone \d+( Pro)?$/.test(d.name));
  console.log(`On ${phone.name}`);
  spawnSync('xcrun', ['simctl', 'boot', phone.udid]);
  sh('xcrun', ['simctl', 'bootstatus', phone.udid]);
  sh('xcrun', ['simctl', 'install', phone.udid, app]);
  device = ['--device', phone.udid];
}

// What the phone writes, for when something goes wrong.
const log =
  kind === 'android'
    ? spawn('sh', ['-c', `adb logcat -v time ReactNative:V ReactNativeJS:V AndroidRuntime:E libc:F DEBUG:F '*:S' > ${out}/phone.log`])
    : spawn('sh', ['-c', `xcrun simctl spawn booted log stream --level error --predicate 'process == "ZwoSocial"' > ${out}/phone.log`]);

const shown = new Set();
/** Puts the pictures that are new in the log, 300 points wide. */
function show() {
  for (const file of readdirSync(out).filter((f) => f.endsWith('.png') && !shown.has(f)).sort()) {
    shown.add(file);
    const [from, to] = [path.join(out, file), path.join(out, `${file}.jpg`)];
    if (kind === 'android') spawnSync('convert', [from, '-resize', '300x', '-quality', '55', to]);
    else spawnSync('sips', ['--resampleWidth', '300', '-s', 'format', 'jpeg', '-s', 'formatOptions', '45', from, '--out', to]);
    if (existsSync(to)) console.log(`::group::${file}\nPICTURE ${file} ${readFileSync(to).toString('base64')}\n::endgroup::`);
  }
}

const someone = () => {
  const number = `9${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
  return { PHONE: number, NAME: 'Yara Neto', USERNAME: `yara_${number.slice(-6)}` };
};
let person = someone();
/** One flow, from the outside. An emulator with no graphics card is slow, and now and then too slow: it is tried twice. */
function flow(name, given = {}) {
  const file = path.join(here, 'flows', `${name}.yaml`);
  const run = () => {
    const values = Object.entries({ ...person, ...given }).flatMap(([k, v]) => ['-e', `${k}=${v}`]);
    const ok = spawnSync('maestro', [...device, 'test', ...values, file], { stdio: 'inherit', cwd: out, timeout: 12 * 60_000 }).status === 0;
    snap(ok ? name : `${name}-failed-${Date.now() % 1e5}`);
    show();
    return ok;
  };
  if (run()) return console.log(`ok   ${name}`);
  console.log(`${name}: once more`);
  if (name === '01-sign-in') person = someone();
  if (run()) return console.log(`ok   ${name}, the second time`);
  throw new Error(name);
}
function snap(name) {
  const to = path.join(out, `${name}.png`);
  if (kind === 'android') writeFileSync(to, spawnSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }).stdout ?? '');
  else spawnSync('xcrun', ['simctl', 'io', 'booted', 'screenshot', to]);
}

let bad = 0;
try {
  flow('01-sign-in');
} catch (e) {
  bad = 1;
  console.log(`FAIL ${e.message}`);
  if (kind === 'android') writeFileSync(path.join(out, 'screen.xml'), spawnSync('adb', ['exec-out', 'uiautomator', 'dump', '/dev/tty']).stdout ?? '');
  console.log(`::group::the last of the phone\n${readFileSync(path.join(out, 'phone.log'), 'utf8').split('\n').slice(-60).join('\n')}\n::endgroup::`);
}
log.kill();
process.exit(bad);
