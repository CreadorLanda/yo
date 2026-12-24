/**
 * The official GitHub bot (#340).
 *
 *   BOT_TOKEN=zsb_… API_URL=https://api.zwosocial.com DATA_DIR=/var/lib/zwosocial/github \
 *     AI_API_KEY=gsk_… bun src/github/main.ts
 */
import { join } from 'node:path';

import { Bot, FileStore } from '@zwosocial/bot';

import { aiFromEnv } from '../lib/ai';
import type { Lang } from '../lib/time';
import { COMMANDS, github } from './bot';
import { GitHub, serverConnector } from './github';
import { GitHubStore } from './store';

const token = process.env.BOT_TOKEN!;
const apiUrl = process.env.API_URL ?? 'https://yo.alexandrelanda.com';
const dataDir = process.env.DATA_DIR ?? './data';
const perDay = Number(process.env.AI_DAILY_PER_PERSON ?? '10');

const bot = new Bot({ token, apiUrl, store: new FileStore(join(dataDir, 'github-bot.json')) });
const { recover } = github(bot, new GitHubStore(join(dataDir, 'github.db')), {
  github: new GitHub(serverConnector(apiUrl, token)),
  ai: aiFromEnv(process.env),
  defaultLang: (process.env.DEFAULT_LANG as Lang) ?? 'en',
  username: () => bot.me.username,
  linkHost: process.env.LINK_HOST ?? 'https://zwosocial.com',
  aiPerDay: Number.isFinite(perDay) && perDay >= 0 ? perDay : 10,
});

await bot.init();
await bot.setCommands(COMMANDS);
await recover();
process.on('SIGTERM', () => bot.stop());
await bot.start();
