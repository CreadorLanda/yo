/**
 * Two people with a chat open, and a group: Nzinga (`A`, light) and Beto (`B`,
 * dark). Waits for steps on localhost:9400 (BENCH_STEPS) and answers with what they logged.
 * A step also has `chat` and `group` (their ids), `log`, `sleep`, `person`,
 * `account`, `chatOf`, `tina`, the account of the third one of the group, and `kept`, an object that stays from one step to the next.
 */
import { createServer } from 'node:http';
import { account, chatOf, person, sleep } from './people.mjs';

const [nzinga, beto, tina] = await Promise.all(['Nzinga', 'Beto', 'Tina'].map(account));
const chat = await chatOf(nzinga, beto);
await chatOf(nzinga, tina);
const made = await nzinga.call('POST', '/api/groups', { title: 'Bairro', name: 'Bairro', member_ids: [beto.id, tina.id] });
const group = made?.chat_id ?? made?.id ?? made?.group?.chat_id ?? made?.group?.id;

const [A, B] = await Promise.all([person(nzinga), person(beto, { dark: true })]);
const end = async () => {
  await Promise.allSettled([A.close(), B.close()]);
  process.exit();
};
process.on('SIGTERM', end);
process.on('SIGINT', end);
// Forgotten, it does not stay open for days.
setTimeout(end, 5 * 3600e3);

const open = async (p, peer) => {
  await p.go('/');
  await p.until('Bairro', 60000);
  await sleep(800);
  await p.tapText(peer);
  await sleep(2500);
};
await Promise.all([open(A, 'Beto'), open(B, 'Nzinga')]);
await A.say('Boas! Vais ao treino hoje?');
await B.say('Vou, às seis');
await B.say('Levas a bola?');
await A.say('Levo. E já treinei no telemóvel');
await B.say('Mostra lá isso');

const Step = Object.getPrototypeOf(async () => {}).constructor;
const kept = {};
createServer(async (req, res) => {
  let step = '';
  for await (const part of req) step += part;
  const out = [];
  const log = (...all) => out.push(all.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))).join(' '));
  const before = console.log;
  console.log = log;
  try {
    const given = { A, B, tina, chat, group, log, sleep, person, account, chatOf, kept };
    await new Step(...Object.keys(given), step)(...Object.values(given));
  } catch (e) {
    log('FAILED', e.stack.slice(0, 500));
  }
  console.log = before;
  res.end(`${out.join('\n')}\n`);
}).listen(Number(process.env.BENCH_STEPS ?? 9400), '127.0.0.1');
console.log('ready', chat, group);
