/**
 * Uses the app on a phone that is running, and keeps what it saw in e2e-out/.
 *
 *   node mobile/e2e/run.mjs android app.apk     the emulator that adb sees
 *   node mobile/e2e/run.mjs iphone  App.app     an iPhone simulator, which it opens
 *
 * The server is already up (server.sh), and Maestro is installed. A flow that fails
 * is tried once more: an emulator without a graphics card is slow, and now and then too slow.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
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
  sh('adb', ['shell', 'settings', 'put', 'secure', 'show_ime_with_hard_keyboard', '0']);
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
    ? spawn('sh', ['-c', `adb logcat -v time ReactNative:V ReactNativeJS:V AndroidRuntime:E libc:F DEBUG:F *:S > ${out}/phone.log`])
    : spawn('sh', ['-c', `xcrun simctl spawn booted log stream --level error --predicate 'process == "ZwoSocial"' > ${out}/phone.log`]);

const number = `9${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
const given = { PHONE: number, NAME: 'Yara Neto', USERNAME: `yara_${number.slice(-6)}` };
const flows = readdirSync(path.join(here, 'flows')).filter((f) => f.endsWith('.yaml')).sort();
let bad = 0;
for (const flow of flows) {
  const run = () =>
    spawnSync('maestro', [...device, 'test', ...Object.entries(given).flatMap(([k, v]) => ['-e', `${k}=${v}`]), '--format', 'junit', '--output', path.join(out, `${flow}.xml`), path.join(here, 'flows', flow)], { stdio: 'inherit', cwd: out, timeout: 12 * 60_000 }).status === 0;
  const ok = run() || (console.log(`${flow}: once more`), run());
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${flow}`);
  if (!ok) {
    bad++;
    break;
  }
}
log.kill();
if (bad) {
  if (kind === 'android') writeFileSync(path.join(out, 'screen.xml'), spawnSync('adb', ['exec-out', 'uiautomator', 'dump', '/dev/tty']).stdout ?? '');
  for (const f of ['screen-at-the-end.png']) {
    const shot = kind === 'android' ? spawnSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }).stdout : null;
    if (shot) writeFileSync(path.join(out, f), shot);
    else spawnSync('xcrun', ['simctl', 'io', 'booted', 'screenshot', path.join(out, f)]);
  }
}
process.exit(bad ? 1 : 0);
