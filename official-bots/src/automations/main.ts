/**
 * The official Automations bot: incoming and outgoing webhooks (#339).
 *
 *   BOT_TOKEN=zsb_… API_URL=https://api.zwosocial.com DATA_DIR=/var/lib/zwosocial/automations \
 *     PUBLIC_URL=https://hooks.zwosocial.com bun src/automations/main.ts
 */
import { join } from 'node:path';

import { Bot, FileStore } from '@zwosocial/bot';

import type { Lang } from '../lib/time';
import { automations, COMMANDS } from './bot';
import { incoming } from './incoming';
import { Outgoing } from './outgoing';
import { MAX_BODY } from './payload';
import { AutomationsStore } from './store';

const publicUrl = (process.env.PUBLIC_URL ?? '').replace(/\/+$/, '');
if (!/^https?:\/\/[^/]+/.test(publicUrl)) {
  console.error('PUBLIC_URL is required: the address other services reach this bot at, e.g. https://hooks.zwosocial.com');
  process.exit(1);
}
const dataDir = process.env.DATA_DIR ?? './data';
const allowPrivate = process.env.ALLOW_PRIVATE_WEBHOOKS === 'true';

const bot = new Bot({
  token: process.env.BOT_TOKEN!,
  apiUrl: process.env.API_URL ?? 'https://yo.alexandrelanda.com',
  store: new FileStore(join(dataDir, 'automations-bot.json')),
});
const store = new AutomationsStore(join(dataDir, 'automations.db'));
const outgoing = new Outgoing({ store, allowPrivate });
automations(bot, { store, outgoing, publicUrl, allowPrivate, defaultLang: (process.env.DEFAULT_LANG as Lang) ?? 'en' });

await bot.init();
await bot.setCommands(COMMANDS);
store.purge(Date.now());
setInterval(() => store.purge(Date.now()), 3_600_000);
outgoing.start();

const server = Bun.serve({
  // Loopback: a reverse proxy with TLS stands in front (README.md).
  hostname: process.env.HOST ?? '127.0.0.1',
  port: Number(process.env.PORT ?? '8791'),
  maxRequestBodySize: MAX_BODY,
  // Longer than an answer can take, so a slow send is not cut off.
  idleTimeout: 30,
  fetch: incoming({ store, send: (chatId, reply) => bot.send(chatId, reply, { isGroup: true }) }),
});
console.log(`[automations] listening on ${server.hostname}:${server.port}`);

process.on('SIGTERM', async () => {
  bot.stop();
  await server.stop();
  await outgoing.stop();
  process.exit(0);
});
await bot.start();
