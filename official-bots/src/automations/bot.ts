import type { Bot, ChatMember, CommandDefinition, Context } from '@zwosocial/bot';

import type { Lang } from '../lib/time';
import { Limiter } from './limit';
import { call, parseTarget } from './net';
import type { Outgoing } from './outgoing';
import { avatarUri, MAX_AVATAR_BYTES, parseButtonId, toReply } from './payload';
import { EVENTS, type AutomationsStore, type EventType, type Hook, type Member } from './store';
import { TEXT } from './text';

export const MAX_HOOKS = 10;
const MAX_NAME = 40;
const LOG_LINES = 15;

const choice = (value: string) => ({ name: value, value });

export const COMMANDS: CommandDefinition[] = [
  {
    name: 'webhook',
    description: 'Connect this group to other services (admins)',
    description_pt: 'Ligar este grupo a outros serviços (admins)',
    options: [
      { name: 'action', description: 'What to do', description_pt: 'O que fazer', type: 'choice', choices: ['list', 'create', 'subscribe', 'log', 'test', 'regenerate', 'delete'].map(choice) },
      { name: 'name', description: 'The webhook’s name', description_pt: 'O nome do webhook', type: 'string' },
      { name: 'avatar', description: 'create: https address of a small picture', description_pt: 'create: endereço https de uma imagem pequena', type: 'string' },
      { name: 'url', description: 'subscribe: https address that gets the events', description_pt: 'subscribe: endereço https que recebe os eventos', type: 'string' },
      { name: 'events', description: 'subscribe: which events', description_pt: 'subscribe: que eventos', type: 'choice', choices: ['all', 'members', 'mentions', 'buttons'].map(choice) },
      { name: 'lang', description: 'The language I write in here', description_pt: 'A língua em que escrevo aqui', type: 'choice', choices: ['pt', 'en'].map(choice) },
    ],
  },
];

const EVENT_SETS: Record<string, EventType[]> = {
  all: [...EVENTS],
  members: ['member.joined', 'member.left'],
  mentions: ['mention'],
  buttons: ['button.clicked'],
};

export type AutomationsOptions = {
  store: AutomationsStore;
  outgoing: Outgoing;
  /** Where the incoming server is reached from outside, without a final slash. */
  publicUrl: string;
  defaultLang: Lang;
  allowPrivate?: boolean;
  now?: () => number;
  /** Fetches a picture; replaced in tests. */
  fetchAvatar?: (url: URL) => Promise<string | null>;
};

export function automations(bot: Bot, opts: AutomationsOptions) {
  const { store, outgoing } = opts;
  const now = opts.now ?? Date.now;
  // Anyone can type a command, and every answer counts towards what the API
  // allows this bot in a chat. Past this it stays quiet.
  const answers = new Limiter(8);
  const tests = new Limiter(3);
  const seenMentions = new Set<string>();

  const langOf = (chatId: string): Lang => store.lang(chatId) ?? opts.defaultLang;
  const addressOf = (h: Hook, token: string) => `${opts.publicUrl}/hooks/${h.id}/${token}`;
  const hostOf = (h: Hook) => new URL(h.url).host;
  const eventNames = (events: EventType[], lang: Lang) => events.map((e) => TEXT[lang].events[e]).join(', ');
  const person = (m: ChatMember | undefined, id: string) => ({ id, username: m?.username ?? '', name: m?.display_name ?? '' });

  const fetchAvatar =
    opts.fetchAvatar ??
    (async (url: URL) => {
      const res = await call(url, { method: 'GET', maxBytes: MAX_AVATAR_BYTES, allowPrivate: opts.allowPrivate });
      return res.status === 200 ? avatarUri(res.body) : null;
    });

  /** The admin asking, or null once they have been told why not. */
  async function admin(ctx: Context): Promise<ChatMember | null> {
    const t = TEXT[langOf(ctx.chatId)];
    if (!ctx.isGroup) {
      await ctx.reply(t.groupsOnly);
      return null;
    }
    const me = (await bot.api.members(ctx.chatId)).find((m) => m.user_id === ctx.senderId);
    if (me?.role === 'admin') return me;
    await ctx.replyPrivately(t.adminsOnly);
    return null;
  }

  const say = (chatId: string, text: string) => bot.send(chatId, text, { isGroup: true });

  // ── Commands ──

  async function create(ctx: Context, me: ChatMember, name: string) {
    const t = TEXT[langOf(ctx.chatId)];
    let avatar: string | null = null;
    const raw = ctx.command?.options.avatar;
    if (raw) {
      const url = parseTarget(raw, opts.allowPrivate);
      avatar = url && (await fetchAvatar(url).catch(() => null));
      if (!avatar) return ctx.replyPrivately(t.badAvatar);
    }
    const { hook, token } = store.addIncoming({ chatId: ctx.chatId, name, avatar, by: ctx.senderId, now: now() });
    try {
      await say(ctx.chatId, t.announceIn(`@${me.username}`, name));
      await ctx.replyPrivately(t.created(name, addressOf(hook, token)));
    } catch (err) {
      // An address nobody saw is of no use, and the name would stay taken.
      store.removeHook(hook.id);
      throw err;
    }
  }

  async function subscribe(ctx: Context, me: ChatMember, name: string) {
    const lang = langOf(ctx.chatId);
    const t = TEXT[lang];
    const url = parseTarget(ctx.command?.options.url ?? '', opts.allowPrivate);
    if (!url) return ctx.replyPrivately(t.badUrl);
    const events = EVENT_SETS[ctx.command?.options.events ?? 'all'] ?? EVENT_SETS.all;
    // Everyone in the group is told before anything about them can leave it.
    await say(ctx.chatId, t.announceOut(`@${me.username}`, url.host, eventNames(events, lang)));
    if (events.includes('member.joined')) store.setMembers(ctx.chatId, await people(ctx.chatId));
    const hook = store.addOutgoing({ chatId: ctx.chatId, name, url: url.href, events, by: ctx.senderId, now: now() });
    try {
      await ctx.replyPrivately(t.subscribed(name, hook.secret));
    } catch (err) {
      store.removeHook(hook.id);
      throw err;
    }
  }

  function list(ctx: Context) {
    const lang = langOf(ctx.chatId);
    const t = TEXT[lang];
    const hooks = store.hooks(ctx.chatId);
    if (!hooks.length) return ctx.replyPrivately(t.none);
    return ctx.replyPrivately({
      text: t.title,
      card: {
        title: t.title,
        fields: hooks.map((h) => ({ name: `${h.kind === 'in' ? '🔗' : '📤'} ${h.name}`, value: h.kind === 'in' ? t.incoming : t.outgoing(hostOf(h), eventNames(h.events, lang)) })),
      },
    });
  }

  function showLog(ctx: Context, hook: Hook) {
    const t = TEXT[langOf(ctx.chatId)];
    const lines = store
      .logs(hook.id, LOG_LINES)
      .map((e) => `${e.ok ? '✅' : '❌'} ${new Date(e.at).toISOString().slice(0, 19).replace('T', ' ')} UTC${e.status ? ` · ${e.status}` : ''}${e.note ? ` · ${e.note}` : ''}`);
    return ctx.replyPrivately(`${t.logTitle(hook.name)}\n\n${lines.join('\n') || t.logEmpty}`);
  }

  async function sendTest(ctx: Context, hook: Hook) {
    const t = TEXT[langOf(ctx.chatId)];
    if (tests.take(ctx.chatId, now())) return ctx.replyPrivately(t.testLimited);
    if (hook.kind === 'in') return bot.send(ctx.chatId, toReply({ text: t.testIn }, hook), { isGroup: true });
    outgoing.emitTo(hook, 'ping', { message: 'Test event from ZwoSocial' });
    return ctx.replyPrivately(t.testOut);
  }

  const confirm = (ctx: Context, hook: Hook, action: 'delete' | 'regenerate') => {
    const t = TEXT[langOf(ctx.chatId)];
    const text = action === 'delete' ? t.confirmDelete(hook.name) : t.confirmRegenerate(hook.name);
    return ctx.replyPrivately({ text, components: [[{ type: 'button', id: `do:${action}:${hook.id}`, label: action === 'delete' ? t.yesDelete : t.yesRegenerate, style: 'danger' }]] });
  };

  /** Tells the person when something breaks, instead of leaving the command unanswered. */
  async function guarded(ctx: Context, run: () => Promise<unknown>) {
    if (answers.take(ctx.chatId, now())) return;
    try {
      await run();
    } catch (err) {
      // The message may hold an address: only the kind of failure is written down.
      console.error(`[automations] command failed: ${(err as { code?: string }).code ?? (err as Error).name}`);
      await ctx.replyPrivately(TEXT[langOf(ctx.chatId)].failed).catch(() => {});
    }
  }

  bot.command('webhook', (ctx) =>
    guarded(ctx, async () => {
      const me = await admin(ctx);
      if (!me) return;
      const o = ctx.command?.options ?? {};
      if (o.lang === 'pt' || o.lang === 'en') {
        store.setLang(ctx.chatId, o.lang);
        if (!o.action) return ctx.replyPrivately(TEXT[o.lang].langSet);
      }
      const t = TEXT[langOf(ctx.chatId)];
      const action = o.action ?? 'list';
      if (action === 'list') return list(ctx);

      const name = (o.name ?? '').replace(/\s+/g, ' ').trim();
      const all = store.hooks(ctx.chatId);
      const hook = all.find((h) => h.name.toLowerCase() === name.toLowerCase());
      if (action === 'create' || action === 'subscribe') {
        if (!name || name.length > MAX_NAME) return ctx.replyPrivately(t.needName);
        if (hook) return ctx.replyPrivately(t.nameTaken(hook.name));
        if (all.length >= MAX_HOOKS) return ctx.replyPrivately(t.tooMany(MAX_HOOKS));
        return action === 'create' ? create(ctx, me, name) : subscribe(ctx, me, name);
      }
      if (!hook) return ctx.replyPrivately(t.notFound);
      if (action === 'log') return showLog(ctx, hook);
      if (action === 'test') return sendTest(ctx, hook);
      if (action === 'delete' || action === 'regenerate') return confirm(ctx, hook, action);
      return list(ctx);
    }),
  );

  // ── Buttons ──

  bot.onInteraction('*', async (ctx) => {
    const id = ctx.componentId ?? '';
    const mine = /^do:(delete|regenerate):([a-f0-9]{16})$/.exec(id);
    if (mine)
      return guarded(ctx, async () => {
        const me = await admin(ctx);
        if (!me) return;
        const t = TEXT[langOf(ctx.chatId)];
        const hook = store.get(mine[2]);
        // The id comes from the person's app: it must be this group's.
        if (!hook || hook.chatId !== ctx.chatId) return ctx.replyPrivately(t.notFound);
        if (mine[1] === 'delete') {
          store.removeHook(hook.id);
          // Who is in the group is only kept while a webhook asks for it.
          if (!wants(ctx.chatId, 'member.joined')) store.setMembers(ctx.chatId, []);
          return say(ctx.chatId, t.announceGone(`@${me.username}`, hook.name));
        }
        const fresh = store.regenerate(hook);
        return ctx.replyPrivately(hook.kind === 'in' ? t.regenerated(hook.name, addressOf(hook, fresh)) : t.newSecret(hook.name, fresh));
      });

    const click = parseButtonId(id);
    const hook = click && store.get(click.hookId);
    const taken =
      click && hook && hook.chatId === ctx.chatId
        ? outgoing.emit(
            ctx.chatId,
            'button.clicked',
            { button_id: click.id, message_id: ctx.messageId ?? null, webhook: { id: hook.id, name: hook.name }, from: person(await memberOf(ctx), ctx.senderId) },
            ctx.senderId,
          )
        : 0;
    if (!taken && !answers.take(ctx.chatId, now())) await ctx.replyPrivately(TEXT[langOf(ctx.chatId)].noListener);
  });

  const memberOf = async (ctx: Context) => (await bot.api.members(ctx.chatId).catch(() => [])).find((m) => m.user_id === ctx.senderId);

  // ── Events ──

  const wants = (chatId: string, type: EventType) => store.hooks(chatId).some((h) => h.events.includes(type));

  bot.onMessage(async (ctx) => {
    // With full read the bot gets every message. Only what is written to it goes out.
    if (!ctx.isGroup || !new RegExp(`(^|[^\\w@])@${bot.me.username}(?!\\w)`, 'i').test(ctx.text)) return;
    if (!wants(ctx.chatId, 'mention')) return;
    if (ctx.messageId) {
      // Then it also comes twice, once addressed and once with the rest.
      const key = `${ctx.chatId}:${ctx.messageId}`;
      if (seenMentions.has(key)) return;
      seenMentions.add(key);
      if (seenMentions.size > 1000) seenMentions.delete(seenMentions.values().next().value!);
    }
    outgoing.emit(ctx.chatId, 'mention', { message_id: ctx.messageId ?? null, text: ctx.text, from: person(await memberOf(ctx), ctx.senderId) }, ctx.senderId);
  });

  async function people(chatId: string): Promise<Member[]> {
    return (await bot.api.members(chatId)).filter((m) => !m.is_bot).map((m) => ({ userId: m.user_id, username: m.username, name: m.display_name }));
  }

  async function compareMembers(chatId: string) {
    if (!wants(chatId, 'member.joined')) return;
    const list = await people(chatId);
    const before = store.members(chatId);
    const after = new Set(list.map((m) => m.userId));
    store.setMembers(chatId, list);
    if (!before.size) return;
    const user = (m: Member) => ({ user: { id: m.userId, username: m.username, name: m.name } });
    for (const m of list) if (!before.has(m.userId)) outgoing.emit(chatId, 'member.joined', user(m), m.userId);
    for (const m of before.values()) if (!after.has(m.userId)) outgoing.emit(chatId, 'member.left', user(m), m.userId);
  }

  bot.on('members.changed', (e) =>
    // A failed look is made up for by the next change: what was known stays.
    e.chat_id ? compareMembers(e.chat_id).catch(() => console.error('[automations] could not read the members')) : undefined,
  );
  bot.on('bot.installed', async (e) => {
    if (e.chat_id) await say(e.chat_id, TEXT[langOf(e.chat_id)].hello).catch(() => {});
  });
  bot.on('bot.removed', (e) => {
    if (e.chat_id) store.removeChat(e.chat_id);
  });
  bot.on('user.data_deletion', (e) => {
    const { user_id } = e.data as { user_id?: string };
    if (user_id) store.forget(user_id);
  });
}
