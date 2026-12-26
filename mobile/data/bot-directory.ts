/**
 * The rules of the bot directory and of asking for the badge (#327), pure so
 * they can be tested without a device. The server has the last word.
 */
import type { BotCategory, BotRequestBody } from '@/data/api/bots';
import { normalizeBotUsername } from '@/data/bot-policy';
import { parseOfficialLink } from '@/data/link-policy';

export const BOT_CATEGORIES: BotCategory[] = ['productivity', 'moderation', 'fun', 'dev_tools'];

export const CATEGORY_ICONS = {
  productivity: 'checkbox-outline',
  moderation: 'shield-outline',
  fun: 'happy-outline',
  dev_tools: 'code-slash-outline',
} as const satisfies Record<BotCategory, string>;

export const MAX_DEVELOPER_NAME = 80;
export const MAX_REQUEST_NOTE = 1000;

/**
 * What was typed or pasted where a bot is chosen. A link finds any bot; a name
 * finds only the verified ones, and your own.
 */
export function readBotQuery(raw: string, hosts?: string[]): { by: 'link' | 'name'; id: string } | null {
  const text = raw.trim();
  if (!text) return null;
  const link = hosts ? parseOfficialLink(text, hosts) : parseOfficialLink(text);
  if (link) return link.type === 'bot' ? { by: 'link', id: link.id } : null;
  const id = normalizeBotUsername(text);
  return id ? { by: 'name', id } : null;
}

/** Whether a bot can be added from its name alone, or needs its link. */
export function foundByName(bot: { verified: boolean; owner_id?: string }, me: string | null | undefined): boolean {
  return bot.verified || (!!me && bot.owner_id === me);
}

/** Whether to warn before trusting a bot: nobody checked it, and it is not yours. */
export function needsWarning(bot: { verified: boolean; owner_id?: string }, me: string | null | undefined): boolean {
  return !foundByName(bot, me);
}

/** An https address with a real host. */
export function isPublicLink(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' && !u.username && !u.password && /[^.]\.[^.]/.test(u.hostname) && raw.trim().length <= 300;
  } catch {
    return false;
  }
}

export type RequestField = keyof BotRequestBody;

/** The fields that are not ready to be sent. */
export function requestProblems(b: Omit<BotRequestBody, 'category'> & { category: BotCategory | '' }): RequestField[] {
  const out: RequestField[] = [];
  if (!b.category) out.push('category');
  const name = [...b.developer_name.trim()].length;
  if (name < 2 || name > MAX_DEVELOPER_NAME) out.push('developer_name');
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(b.contact_email.trim())) out.push('contact_email');
  if (!isPublicLink(b.privacy_url)) out.push('privacy_url');
  if (b.website.trim() && !isPublicLink(b.website)) out.push('website');
  if ([...b.note.trim()].length > MAX_REQUEST_NOTE) out.push('note');
  return out;
}
