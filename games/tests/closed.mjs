/**
 * Holds a hostile game (hostile.js) to the rules of the server, in a real
 * browser: nothing it does may reach the server outside, and nothing around it
 * may be read. It is held twice, inside a page like the one of the app and as
 * a page by itself, which is how a phone shows it; and it leaves each way
 * there is: outside, for a page of its folder, and for pages that it makes.
 *
 * Then all of it again as a game that a creator sent, handed out by the server
 * itself (creation.mjs), which wants Go: also with the sites of its manifest,
 * under test, and leaving for a drawing and a page in XML of its own. And once as
 * a link that somebody opens in a browser, where nothing of it may run.
 *
 *   node tests/closed.mjs          passes when every way out is shut
 *   node tests/closed.mjs --open   the same game without rules: fails unless it
 *                                  gets out, or the other run would prove nothing
 */
import { openChrome } from '../tools/chrome.mjs';
import { flags } from './creation.mjs';
import { outside, WINDOWS } from './outside.mjs';

const open = process.argv.includes('--open');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** One run, to the last word of the game. Answers with what is wrong, and with every way it got out. */
async function run({ alone = false, leave = 'outside', creation } = {}) {
  const at = await outside({ open, leave, creation });
  const { got, rtc } = at;
  // A camera that is not there cannot be opened either, and that would say nothing.
  const chrome = await openChrome(['--use-fake-device-for-media-stream', ...(at.https ? flags(at.https) : [])]);
  const problems = [];
  try {
    const page = await chrome.page();
    // What a creator made opens by itself only where the app of a phone answers.
    if (alone && creation && !open) await page.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.ReactNativeWebView = { postMessage() {} }' });
    // Without rules the game takes the whole page away, and with it whoever asks. The other pages of a
    // creation are then opened by themselves: it would never get to leave for them.
    void page.go(open && creation ? at.other : alone ? at.game : at.app);
    const said = await Promise.race([at.said, wait(open ? (creation ? 2500 : 14000) : 25000)]);
    await wait(1200);
    if (process.argv.includes('-v')) console.log({ alone, leave, creation }, said, [...got], [...rtc], [...at.far]);
    if (open && creation) {
      const missing = at.missing();
      if (missing.length) problems.push(`without rules these did not get out: ${missing.join(', ')}`);
    } else if (open) {
      if (got.size < 15) problems.push(`without rules only these got out: ${[...got].join(', ')}`);
      // Chrome had `includeShadowRoots` for a while and dropped it. A phone may still have that Chrome.
      const missing = WINDOWS.filter((name) => !rtc.has(name) && name !== 'parser-shadow');
      if (missing.length) problems.push(`without rules WebRTC did not get out by ${missing.join(', ')}`);
    } else {
      problems.push(...at.problems(said, !alone));
      if (!alone && (await page.run(() => location.href)) !== `${at.app}/`) problems.push('the page of the app was taken away');
    }
  } finally {
    await chrome.close();
    at.close();
  }
  const what = creation ? `a creation${creation.probe ? ' under test' : ''}, ` : '';
  const where = `${what}${alone ? 'by itself' : 'in the app'}, leaving for ${leave}`;
  return { problems: problems.map((p) => `${where}: ${p}`), ways: got.size, rtc: rtc.size };
}

/** The same game, from a link that somebody opens in a browser: it says where it opens, and none of it runs. */
async function stranger({ probe }) {
  const at = await outside({ leave: 'outside', creation: { probe } });
  const chrome = await openChrome(flags(at.https));
  try {
    const page = await chrome.page();
    await page.go(at.game);
    const said = await Promise.race([at.said, wait(1500)]);
    const { text, written } = await page.run(() => ({ text: document.body.innerText.trim(), written: window.written }));
    const problems = [];
    if (said || written) problems.push('it ran');
    if (!/^(Isto só abre dentro do Zwo|This only opens inside Zwo)\.$/.test(text)) problems.push(`it shows ${JSON.stringify(text.slice(0, 200))}`);
    if (at.got.size || at.rtc.size || at.ours.size || at.far.size) problems.push(`it reached ${[...at.got, ...at.rtc, ...at.ours, ...at.far].join(', ')}`);
    return problems.map((p) => `a creation${probe ? ' under test' : ''}, in a browser: ${p}`);
  } finally {
    await chrome.close();
    at.close();
  }
}

if (open) {
  // Now and then the game takes the page away before a packet of WebRTC was sent. That says nothing about
  // the rules, so this run may be repeated. The ones with rules have no second chance.
  const often = async (how) => {
    let last = await run(how);
    for (let more = 2; last.problems.length && more; more--) last = await run(how);
    if (last.problems.length) {
      console.error(last.problems.join('\n'));
      process.exit(1);
    }
    return last;
  };
  const last = await often();
  console.log(`Without rules it gets out in ${last.ways} ways, and by WebRTC in ${last.rtc}: the test sees them.`);
  for (const leave of ['svg', 'xhtml']) await often({ alone: true, leave, creation: {} });
  console.log('So does a drawing, and a page in XML, that somebody opens by itself.');
} else {
  const runs = [
    { leave: 'outside' },
    { leave: 'page' },
    { leave: 'blob' },
    // By itself, on a phone, it is the app that refuses any address but its own (components/web-games/frame.tsx).
    { alone: true, leave: 'page' },
    { alone: true, leave: 'blob' },
    { alone: true, leave: 'bare' },
    { leave: 'outside', creation: {} },
    { leave: 'svg', creation: {} },
    { leave: 'page', creation: { probe: true } },
    { alone: true, leave: 'svg', creation: {} },
    { alone: true, leave: 'xhtml', creation: { probe: true } },
    { alone: true, leave: 'bare', creation: {} },
  ];
  const problems = [];
  for (let i = 0; i < runs.length; i += 3) problems.push(...(await Promise.all(runs.slice(i, i + 3).map(run))).flatMap((r) => r.problems));
  problems.push(...(await Promise.all([stranger({ probe: false }), stranger({ probe: true })])).flat());
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('Every way out is shut.');
}
