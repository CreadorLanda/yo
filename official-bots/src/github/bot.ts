import type { Bot, Card, ChatMember, Choice, Component, Context, Reply } from '@zwosocial/bot';

import type { Ai } from '../lib/ai';
import type { Lang } from '../lib/time';
import { GitHubError, isBranch, itemUrl, parseRepo, type GitHub, type Item, type MergeMethod, type Pull } from './github';
import type { Chat, GitHubStore, Job, JobData, JobKind } from './store';
import { TEXT } from './text';
import { aiIssue, aiPull, BODY_MAX, clip, plainIssue, plainPull, readable, TITLE_MAX } from './writer';

export { COMMANDS } from './text';

export type GitHubOptions = {
  github: GitHub;
  /** Null when no AI is set up: the bot then arranges the person's own words. */
  ai: Ai | null;
  defaultLang: Lang;
  /** The bot's own username, known once it has signed in. */
  username: () => string;
  /** Where ZwoSocial links live, e.g. https://zwosocial.com. */
  linkHost: string;
  /** AI requests one person gets per day. */
  aiPerDay?: number;
  now?: () => number;
};

/** A form field, with what the published SDK's types do not have yet. */
type FormField = Extract<Component, { type: 'form' }>['fields'][number] & { value?: string; multiline?: boolean };
type Action = Exclude<JobKind, 'issue' | 'pull'>;
const ACTIONS: readonly string[] = ['close', 'reopen', 'merge', 'comment'];
const MERGE_METHODS: readonly string[] = ['merge', 'squash', 'rebase'];
/** The SDK waits 3 s for suggestions, and other events wait behind them. */
const SUGGEST_MS = 2000;

const gray = { color: 'info' } as const;

/** Wires the GitHub bot onto `bot`. */
export function github(bot: Bot, store: GitHubStore, opts: GitHubOptions) {
  const { github: gh, ai } = opts;
  const now = opts.now ?? (() => Date.now());
  const aiPerDay = opts.aiPerDay ?? 10;

  const lang = (chatId: string): Lang => store.chat(chatId)?.lang ?? opts.defaultLang;
  const words = (chatId: string) => TEXT[lang(chatId)];

  /**
   * GitHub and the AI take seconds, and the SDK handles one event at a time.
   * This work leaves that queue, so one slow answer does not stop every other
   * chat. Problems are told to the person who asked.
   */
  const running = new Set<Promise<void>>();
  function later(ctx: Context, work: () => Promise<unknown>): void {
    const p: Promise<void> = work()
      .catch((err) => report(ctx, err))
      .catch((err) => console.error('[github] report', err instanceof Error ? err.message : err))
      .then(() => void running.delete(p));
    running.add(p);
  }

  async function report(ctx: Context, err: unknown): Promise<void> {
    const x = words(ctx.chatId);
    if (err instanceof GitHubError) {
      if (err.kind === 'account') return askForAccount(ctx, { connected: false, granted: false });
      return ctx.replyPrivately(explain(err, lang(ctx.chatId)));
    }
    console.error('[github]', err instanceof Error ? err.message : err);
    return ctx.replyPrivately(x.broken);
  }

  // ── Who may do what ──

  async function member(ctx: Context): Promise<ChatMember | undefined> {
    // Asked every time: a role that was taken away must count at once.
    return (await bot.api.members(ctx.chatId)).find((m) => m.user_id === ctx.senderId);
  }

  async function nameOf(ctx: Context): Promise<string> {
    const m = await member(ctx).catch(() => undefined);
    return m ? `@${m.username}` : '?';
  }

  async function isAdmin(ctx: Context): Promise<boolean> {
    return !ctx.isGroup || (await member(ctx))?.role === 'admin';
  }

  /** The chat's repository, or null after telling the person there is none. */
  async function repoHere(ctx: Context): Promise<Chat | null> {
    const chat = store.chat(ctx.chatId);
    if (chat) return chat;
    const x = words(ctx.chatId);
    await ctx.replyPrivately((await isAdmin(ctx)) ? x.noRepo : x.noRepoMember);
    return null;
  }

  /** The same, for someone about to change something. */
  async function repoToChange(ctx: Context): Promise<Chat | null> {
    const chat = await repoHere(ctx);
    if (!chat || !ctx.isGroup || chat.who === 'everyone') return chat;
    const role = (await member(ctx))?.role;
    if (role === 'admin' || role === 'moderator') return chat;
    await ctx.replyPrivately(words(ctx.chatId).writersOnly);
    return null;
  }

  /** The person's GitHub login, or null after telling them how to link it. */
  async function account(ctx: Context, jobId?: number): Promise<{ login: string } | null> {
    const st = await gh.status(ctx.senderId);
    if (st.connected && st.granted) return { login: st.account ?? '' };
    await askForAccount(ctx, st, jobId);
    return null;
  }

  async function askForAccount(ctx: Context, st: { connected: boolean; granted: boolean }, jobId?: number): Promise<void> {
    const x = words(ctx.chatId);
    const [title, body] = st.connected ? [x.allowTitle, x.allowBody] : [x.connectTitle, x.connectBody];
    const link: Component = {
      type: 'button',
      label: st.connected ? x.allow : x.connect,
      style: 'link',
      url: `${opts.linkHost.replace(/\/+$/, '')}/b/${opts.username()}?connect=github`,
    };
    await ctx.replyPrivately({
      text: title,
      card: { description: body, color: 'primary', ...(jobId ? {} : { footer: x.connectAgain }) },
      components: [jobId ? [link, { type: 'button', id: `go:${jobId}`, label: x.goOn, style: 'secondary' }] : [link]],
    });
  }

  // ── Texts to confirm: /issue and /pr ──

  const canUseAi = (chat: Chat | null): chat is Chat => !!ai && !!chat?.ai && aiPerDay > 0;

  function draftCard(job: Job, author: string): Reply {
    const chat = store.chat(job.chatId);
    const x = words(job.chatId);
    const d = job.data;
    const isPull = job.kind === 'pull';
    const head = isPull ? x.newPull : x.newIssue;
    if (job.state === 'writing' || job.state === 'sending') {
      const doing = job.state === 'writing' ? x.writing : x.creating;
      return { text: head, card: { description: doing, footer: job.repo, ...gray } };
    }
    if (job.state === 'cancelled') return { text: head, card: { description: x.cancelled, ...gray } };
    if (job.state === 'unsure') {
      return {
        text: head,
        card: { description: x.unsure, footer: job.repo, color: 'warning' },
        components: [[{ type: 'button', label: x.onGitHub, style: 'link', url: itemUrl(job.repo, 0, isPull) }]],
      };
    }
    const files = d.files ?? [];
    const sum = (k: 'additions' | 'deletions') => files.reduce((n, f) => n + f[k], 0);
    const note = d.aiFailed ? (d.model ? (d.aiFailed === 'limit' ? x.aiKeptLimit : x.aiKept) : d.aiFailed === 'limit' ? x.aiLimit : x.aiError) : d.model && ai ? x.byAi(ai.provider) : '';
    const card: Card = {
      title: d.title,
      description: readable(d.body ?? ''),
      fields: [
        { name: x.repo, value: `${job.repo} (${chat?.isPrivate === false ? x.public : x.private})` },
        ...(isPull ? [{ name: x.branches, value: `${d.from} → ${d.to}` }, { name: x.changes, value: x.counts(d.commitTotal ?? 0, files.length, sum('additions'), sum('deletions')) }] : []),
        ...(d.labels?.length ? [{ name: x.labels, value: d.labels.join(', ') }] : []),
      ],
      footer: [note, x.onlyAuthor(author)].filter(Boolean).join(' '),
      color: 'primary',
    };
    return {
      text: head,
      card,
      components: [
        [
          { type: 'button', id: `do:${job.id}`, label: isPull ? x.createPull : x.createIssue, style: 'primary' },
          { type: 'button', id: `edit:${job.id}`, label: x.edit, style: 'secondary' },
        ],
        ...(isPull ? [[{ type: 'button', id: `do:${job.id}:draft`, label: x.createDraft, style: 'secondary' } as const]] : []),
        [
          ...(canUseAi(chat) ? [{ type: 'button', id: `ai:${job.id}`, label: x.rewrite, style: 'secondary' } as const] : []),
          { type: 'button', id: `no:${job.id}`, label: x.cancel, style: 'secondary' },
        ],
      ],
    };
  }

  /** Shows a job in its one message, which changes as the job does. */
  async function show(jobId: number, author: string, isGroup: boolean, reply?: Reply): Promise<void> {
    const job = store.job(jobId);
    if (!job) return;
    const body = reply ?? draftCard(job, author);
    const to = { isGroup, to: job.userId };
    if (job.messageId) {
      try {
        return await bot.edit(job.chatId, job.messageId, body, to);
      } catch {
        // The message was deleted: say it again below.
      }
    }
    store.setMessage(job.id, (await bot.send(job.chatId, body, to)).id);
  }

  /** From the notes to a text to confirm. The job is `waiting`. */
  async function begin(ctx: Context, job: Job): Promise<void> {
    if (!(await account(ctx, job.id))) return;
    if (!store.move(job.id, 'waiting', 'writing')) return ctx.replyPrivately(words(ctx.chatId).settled);
    if (job.kind === 'pull') {
      const { from = '', to = '' } = job.data;
      try {
        const diff = await gh.compare(ctx.senderId, job.repo, to, from);
        if (!diff.commits.length) {
          store.finish(job.id, 'cancelled');
          return ctx.replyPrivately(words(ctx.chatId).nothingToMerge(from, to));
        }
        const plain = plainPull({ notes: job.data.notes ?? '', title: job.data.ownTitle, from, to, commits: diff.commits, files: diff.files });
        store.setData(job.id, { ...job.data, ...plain, commits: diff.commits.slice(0, 40), commitTotal: diff.total, files: diff.files.slice(0, 100) });
      } catch (err) {
        store.finish(job.id, 'cancelled');
        throw err;
      }
    }
    await write(ctx, job.id);
  }

  /** Has the AI write a `writing` job, or leaves the text it has, and shows it. */
  async function write(ctx: Context, jobId: number, previous?: string): Promise<void> {
    const author = await nameOf(ctx);
    const chat = store.chat(ctx.chatId);
    const d = store.job(jobId)?.data;
    if (!d) return;
    if (ai && canUseAi(chat)) {
      if (!store.takeAi(ctx.senderId, now(), aiPerDay)) {
        store.setData(jobId, { ...d, aiFailed: 'limit' });
      } else {
        await show(jobId, author, ctx.isGroup);
        store.setData(jobId, await written(ctx, jobId, d, chat, previous));
      }
    }
    store.move(jobId, 'writing', 'ready');
    await show(jobId, author, ctx.isGroup);
  }

  async function written(ctx: Context, jobId: number, d: JobData, chat: Chat, previous?: string): Promise<JobData> {
    try {
      const isPull = store.job(jobId)?.kind === 'pull';
      const text = isPull
        ? await aiPull(ai!, { notes: d.notes ?? '', title: d.ownTitle, from: d.from ?? '', to: d.to ?? '', commits: d.commits ?? [], files: d.files ?? [] }, chat.lang, previous)
        : // Labels are a nicety: without them the issue is still right.
          await aiIssue(ai!, { notes: d.notes ?? '', title: d.ownTitle, labels: await gh.labels(ctx.senderId, chat.repo).catch(() => []) }, chat.lang, previous);
      return { ...d, ...text, aiFailed: undefined };
    } catch (err) {
      console.error('[github] ai', err instanceof Error ? err.message : err);
      return { ...d, aiFailed: 'error' };
    }
  }

  bot.command('issue', (ctx) => {
    const o = ctx.command?.options ?? {};
    const title = (o.title ?? '').trim();
    const notes = (o.text ?? (title ? '' : afterCommand(ctx.text))).trim() || title;
    if (!notes) return ctx.replyPrivately(words(ctx.chatId).needNotes);
    later(ctx, async () => {
      const chat = await repoToChange(ctx);
      if (!chat) return;
      store.dropOld(now());
      const data: JobData = { ...plainIssue({ notes, title, labels: [] }), notes: clip(notes, 4000), ownTitle: title ? clip(title, TITLE_MAX) : undefined };
      await begin(ctx, store.addJob({ chatId: ctx.chatId, userId: ctx.senderId, kind: 'issue', state: 'waiting', repo: chat.repo, data, createdAt: now() }));
    });
  });

  bot.command('pr', (ctx) => {
    const o = ctx.command?.options ?? {};
    const x = words(ctx.chatId);
    const loose = o.from ? [] : afterCommand(ctx.text).split(/\s+/).filter(Boolean);
    const from = (o.from ?? loose[0] ?? '').trim();
    if (!from) return ctx.replyPrivately(x.needBranch);
    later(ctx, async () => {
      const chat = await repoToChange(ctx);
      if (!chat) return;
      const to = (o.to ?? loose[1] ?? chat.defaultBranch).trim();
      if (!isBranch(from) || !isBranch(to)) return ctx.replyPrivately(x.badBranch);
      if (from === to) return ctx.replyPrivately(x.sameBranch);
      store.dropOld(now());
      const data: JobData = { from, to, notes: clip((o.text ?? '').trim(), 2000), ownTitle: o.title?.trim() ? clip(o.title.trim(), TITLE_MAX) : undefined };
      await begin(ctx, store.addJob({ chatId: ctx.chatId, userId: ctx.senderId, kind: 'pull', state: 'waiting', repo: chat.repo, data, createdAt: now() }));
    });
  });

  async function editForm(ctx: Context, job: Job): Promise<void> {
    const x = words(ctx.chatId);
    // Prefilled, and with room for a paragraph, in apps that know how; in
    // the others an empty field means "leave it as it is".
    const fields: FormField[] = [
      { id: 'title', label: x.title, type: 'text', value: job.data.title },
      { id: 'body', label: x.description, type: 'text', value: job.data.body, multiline: true },
    ];
    const form: Component = { type: 'form', id: `save:${job.id}:${job.rev}`, submit_label: x.save, fields };
    await ctx.replyPrivately({ text: x.edit, components: [[form]] });
  }

  async function save(ctx: Context, job: Job, rev: number): Promise<void> {
    const x = words(ctx.chatId);
    if (job.state !== 'ready') return ctx.replyPrivately(x.settled);
    if (job.rev !== rev) return ctx.replyPrivately(x.oldForm);
    const v = (ctx.values ?? {}) as Record<string, string>;
    const title = clip((v.title ?? '').replace(/\s+/g, ' ').trim(), TITLE_MAX) || job.data.title;
    const body = clip((v.body ?? '').trim(), BODY_MAX) || job.data.body;
    // Once someone has worked on the text, it is no longer the AI's.
    const own = body !== job.data.body;
    store.setData(job.id, { ...job.data, title, body, aiFailed: undefined, ...(own ? { model: undefined } : {}) });
    await show(job.id, await nameOf(ctx), ctx.isGroup);
  }

  // ── Changes to confirm: close, reopen, merge, comment ──

  async function propose(ctx: Context, action: Action, number: number, text = '', repo?: string): Promise<void> {
    const chat = await repoToChange(ctx);
    if (!chat) return;
    const x = words(ctx.chatId);
    if (repo && repo !== chat.repo) return ctx.replyPrivately(x.repoChanged);
    const me = await account(ctx);
    if (!me) return;
    const item = await gh.item(ctx.senderId, chat.repo, number);
    const problem = cannot(action, item, lang(ctx.chatId));
    if (problem) return ctx.replyPrivately(problem);

    const pull = item.isPull ? (item as Pull) : null;
    const data: JobData = { title: clip(item.title, TITLE_MAX), number: item.number, isPull: item.isPull, body: clip(text, 4000), sha: pull?.sha };
    const job = store.addJob({ chatId: ctx.chatId, userId: ctx.senderId, kind: action, state: 'ready', repo: chat.repo, data, createdAt: now() });
    const button = (label: string, variant = '', style: 'primary' | 'secondary' | 'danger' = 'primary'): Component => ({ type: 'button', id: `do:${job.id}${variant ? `:${variant}` : ''}`, label, style });
    const cancel: Component = { type: 'button', id: `no:${job.id}`, label: x.cancel, style: 'secondary' };

    if (action === 'comment' && !text) {
      const fields: FormField[] = [{ id: 'body', label: x.yourComment, type: 'text', required: true, multiline: true }];
      const form: Component = { type: 'form', id: `say:${job.id}`, submit_label: x.commentSend, fields };
      return ctx.replyPrivately({ text: x.commentTitle(number), card: { title: item.title, footer: `${chat.repo}. ${x.asYou(me.login)}.`, color: 'primary' }, components: [[form]] });
    }

    const ask = { close: x.closeAsk, reopen: x.reopenAsk, merge: x.mergeAsk, comment: x.commentAsk }[action](number);
    const rows: Record<Action, Component[]> = {
      close: item.isPull ? [button(x.close, '', 'danger')] : [button(x.closeDone), button(x.closeSkip, 'not_planned', 'secondary')],
      reopen: [button(x.reopen)],
      merge: chat.mergeMethods.map((m, i) => button(x.mergeWith[m], m, i === 0 ? 'primary' : 'secondary')),
      comment: [button(x.commentSend)],
    };
    await ctx.replyPrivately({
      text: ask,
      card: {
        title: item.title,
        description: action === 'comment' ? text : action === 'merge' && pull?.mergeState === 'blocked' ? x.mergeBlocked : undefined,
        ...(action === 'merge' && pull ? { fields: [{ name: x.branches, value: `${pull.from} → ${pull.to}` }] } : {}),
        footer: `${chat.repo}. ${x.asYou(me.login)}.`,
        color: action === 'close' ? 'warning' : 'primary',
      },
      components: [rows[action], [cancel]],
    });
  }

  function cannot(action: Action, item: Item | Pull, l: Lang): string | null {
    const x = TEXT[l];
    const n = item.number;
    const pull = item.isPull ? (item as Pull) : null;
    if (action === 'comment') return null;
    if (pull?.merged) return x.alreadyMerged(n);
    if (action === 'reopen') return item.open ? x.alreadyOpen(n) : null;
    if (action === 'merge' && !pull) return x.notPull(n);
    if (!item.open) return x.alreadyClosed(n);
    if (action === 'merge' && pull?.draft) return x.isDraft(n);
    if (action === 'merge' && pull?.mergeable === false) return x.conflicts(n);
    return null;
  }

  // ── Doing it ──

  /** The person confirmed. Only here does anything change on GitHub. */
  async function confirm(ctx: Context, jobId: number, variant: string): Promise<void> {
    const x = words(ctx.chatId);
    const chat = await repoToChange(ctx);
    if (!chat) return;
    const isText = (k: JobKind) => k === 'issue' || k === 'pull';
    // Claimed before anything is sent: a second tap finds it taken.
    if (!store.move(jobId, 'ready', 'sending')) return ctx.replyPrivately(x.settled);
    const job = store.job(jobId)!;
    const author = await nameOf(ctx);
    try {
      if (chat.repo !== job.repo) throw new GitHubError('refused', 'repo_changed');
      if (isText(job.kind)) await show(jobId, author, ctx.isGroup);
      const number = await send(ctx.senderId, job, variant);
      store.finish(jobId, 'done', number);
      await announce(ctx, job, number, author);
    } catch (err) {
      if (err instanceof GitHubError && err.kind === 'unsure') {
        store.finish(jobId, 'unsure');
        if (isText(job.kind)) return show(jobId, author, ctx.isGroup);
      } else if (store.move(jobId, 'sending', 'ready') && isText(job.kind)) {
        // Nothing was created: the text is still there to fix or try again.
        await show(jobId, author, ctx.isGroup).catch(() => {});
      }
      throw err;
    }
  }

  async function send(userId: string, job: Job, variant: string): Promise<number> {
    const d = job.data;
    const n = d.number ?? 0;
    switch (job.kind) {
      case 'issue':
        return gh.createIssue(userId, job.repo, { title: d.title ?? '', body: d.body ?? '', labels: d.labels ?? [] });
      case 'pull':
        return gh.createPull(userId, job.repo, { title: d.title ?? '', body: d.body ?? '', from: d.from ?? '', to: d.to ?? '', draft: variant === 'draft' });
      case 'close':
        await gh.setState(userId, job.repo, n, false, d.isPull ? undefined : variant === 'not_planned' ? 'not_planned' : 'completed');
        return n;
      case 'reopen':
        await gh.setState(userId, job.repo, n, true);
        return n;
      case 'merge':
        await gh.merge(userId, job.repo, n, d.sha ?? '', MERGE_METHODS.includes(variant) ? (variant as MergeMethod) : 'merge');
        return n;
      case 'comment':
        await gh.comment(userId, job.repo, n, d.body ?? '');
        return n;
    }
  }

  /** What was done, where everyone in the chat sees it. */
  async function announce(ctx: Context, job: Job, number: number, author: string): Promise<void> {
    const x = words(ctx.chatId);
    const d = job.data;
    const isPull = job.kind === 'pull' || !!d.isPull;
    const did = { issue: x.created, pull: x.created, close: x.didClose, reopen: x.didReopen, merge: x.didMerge, comment: x.didComment }[job.kind](author);
    const title = `${number ? `#${number} ` : ''}${d.title ?? ''}`;
    const open = job.kind !== 'close' && job.kind !== 'merge';
    const reply: Reply = {
      text: did,
      card: {
        title,
        description: job.kind === 'comment' ? clip(readable(d.body ?? ''), 600) : undefined,
        footer: job.repo,
        color: job.kind === 'close' ? 'info' : 'success',
      },
      components: [itemButtons(ctx.chatId, job.repo, number, isPull, open, job.kind === 'merge')],
    };
    if (job.kind === 'issue' || job.kind === 'pull') return show(job.id, author, ctx.isGroup, reply);
    await bot.send(ctx.chatId, reply, { isGroup: ctx.isGroup, to: ctx.senderId });
  }

  function itemButtons(chatId: string, repo: string, number: number, isPull: boolean, open: boolean, merged: boolean): Component[] {
    const x = words(chatId);
    const link: Component = { type: 'button', label: x.onGitHub, style: 'link', url: itemUrl(repo, number, isPull) };
    if (!number) return [link];
    const ref = store.ref(chatId, repo, number, isPull).id;
    const button = (id: string, label: string): Component => ({ type: 'button', id: `${id}:${ref}`, label, style: 'secondary' });
    return [
      ...(open ? [...(isPull ? [button('merge', x.merge)] : []), button('comment', x.comment), button('close', x.close)] : merged ? [] : [button('reopen', x.reopen)]),
      link,
    ];
  }

  // ── Looking: /gh ──

  async function list(ctx: Context, kind: 'issues' | 'pulls'): Promise<void> {
    const chat = await repoHere(ctx);
    if (!chat || !(await account(ctx))) return;
    const x = words(ctx.chatId);
    const items = (await gh.list(ctx.senderId, chat.repo, kind)).slice(0, 20);
    if (!items.length) return void (await ctx.reply(kind === 'issues' ? x.noIssues : x.noPulls));
    const title = kind === 'issues' ? x.openIssues : x.openPulls;
    const line = (i: Item) => `#${i.number} ${clip(i.title, 80)}`;
    await ctx.reply({
      text: title,
      card: { description: items.map(line).join('\n'), footer: chat.repo, ...gray },
      components: [[{ type: 'select', id: 'show', placeholder: x.pick, options: items.map((i) => ({ label: line(i).slice(0, 80), value: String(store.ref(ctx.chatId, chat.repo, i.number, i.isPull).id) })) }]],
    });
  }

  async function showItem(ctx: Context, number: number, repo?: string): Promise<void> {
    const chat = await repoHere(ctx);
    if (!chat) return;
    const x = words(ctx.chatId);
    if (repo && repo !== chat.repo) return ctx.replyPrivately(x.repoChanged);
    if (!(await account(ctx))) return;
    const i = await gh.item(ctx.senderId, chat.repo, number);
    const pull = i.isPull ? (i as Pull) : null;
    const state = pull?.merged ? x.merged : !i.open ? x.closed : pull?.draft ? x.draft : x.open;
    await ctx.reply({
      text: i.isPull ? 'Pull request' : 'Issue',
      card: {
        title: `#${i.number} ${i.title}`,
        description: clip(readable(i.body), 700),
        fields: [
          { name: x.state, value: state, inline: true },
          ...(i.author ? [{ name: x.author, value: `@${i.author}`, inline: true }] : []),
          ...(i.labels.length ? [{ name: x.labels, value: i.labels.join(', '), inline: true }] : []),
          ...(pull ? [{ name: x.branches, value: `${pull.from} → ${pull.to}` }] : []),
        ],
        footer: chat.repo,
        color: pull?.merged ? 'success' : i.open ? 'primary' : 'info',
      },
      components: [itemButtons(ctx.chatId, chat.repo, i.number, i.isPull, i.open, !!pull?.merged)],
    });
  }

  bot.command('gh', (ctx) => {
    const o = ctx.command?.options ?? {};
    const loose = o.action ? null : /^(\S+)(?:\s+#?(\d+))?\s*([\s\S]*)$/.exec(afterCommand(ctx.text));
    const action = (o.action ?? loose?.[1] ?? 'issues').toLowerCase();
    const number = Number(String(o.number ?? loose?.[2] ?? '').replace(/^#/, ''));
    const text = (o.text ?? loose?.[3] ?? '').trim();
    later(ctx, async () => {
      if (action === 'issues' || action === 'prs') return list(ctx, action === 'prs' ? 'pulls' : 'issues');
      if (!Number.isSafeInteger(number) || number < 1) return ctx.replyPrivately(words(ctx.chatId).needNumber);
      if (ACTIONS.includes(action)) return propose(ctx, action as Action, number, text);
      return showItem(ctx, number);
    });
  });

  // ── Setting up: /repo ──

  bot.command('repo', (ctx) => {
    const o = ctx.command?.options ?? {};
    const any = ['name', 'who', 'ai', 'lang'].some((k) => o[k] !== undefined);
    const name = (o.name ?? (any ? '' : afterCommand(ctx.text))).trim();
    later(ctx, async () => {
      if (!name && !any) return settings(ctx);
      const x = words(ctx.chatId);
      if (!(await isAdmin(ctx))) return ctx.replyPrivately(x.adminsOnly);
      const cur = store.chat(ctx.chatId);
      if (/^(?:off|none|desligar|nenhum)$/i.test(name)) {
        store.removeChat(ctx.chatId);
        return ctx.reply(x.unlinked);
      }
      let chat = cur;
      if (name) {
        const wanted = parseRepo(name);
        if (!wanted) return ctx.replyPrivately(x.badRepo);
        if (!(await account(ctx))) return;
        // Read as the person choosing it: a repository they cannot see cannot be linked.
        const repo = await gh.repo(ctx.senderId, wanted);
        chat = {
          chatId: ctx.chatId,
          isGroup: ctx.isGroup,
          repo: repo.fullName,
          isPrivate: repo.isPrivate,
          defaultBranch: repo.defaultBranch,
          mergeMethods: repo.mergeMethods,
          who: cur?.who ?? 'everyone',
          ai: cur?.ai ?? true,
          lang: cur?.lang ?? opts.defaultLang,
          linkedBy: ctx.senderId,
        };
      }
      if (!chat) return ctx.replyPrivately(x.noRepo);
      if (o.who === 'everyone' || o.who === 'admins') chat = { ...chat, who: o.who };
      if (o.ai === 'on' || o.ai === 'off') chat = { ...chat, ai: o.ai === 'on' };
      if (o.lang === 'pt' || o.lang === 'en') chat = { ...chat, lang: o.lang };
      store.saveChat(chat);
      const y = TEXT[chat.lang];
      await ctx.reply({
        text: y.linked(chat.repo),
        card: { description: [y.linkedBody, ai && chat.ai ? y.aiNotice(ai.provider) : ''].filter(Boolean).join('\n\n'), fields: chatFields(chat), color: 'success' },
      });
    });
  });

  function chatFields(chat: Chat): NonNullable<Card['fields']> {
    const x = TEXT[chat.lang];
    return [
      { name: x.repo, value: `${chat.repo} (${chat.isPrivate ? x.private : x.public})` },
      ...(chat.isGroup ? [{ name: x.whoCan, value: chat.who === 'admins' ? x.admins : x.everyone }] : []),
      { name: x.ai, value: !ai ? x.noAi : chat.ai ? x.on : x.off },
    ];
  }

  async function settings(ctx: Context): Promise<void> {
    const chat = await repoHere(ctx);
    if (!chat) return;
    const x = words(ctx.chatId);
    const st = await gh.status(ctx.senderId);
    const mine = st.connected && st.granted ? (st.account ? `@${st.account}` : x.on) : x.accountNone;
    await ctx.replyPrivately({ text: 'GitHub', card: { fields: [...chatFields(chat), { name: x.account, value: mine }], ...gray } });
    if (!st.connected || !st.granted) await askForAccount(ctx, st);
  }

  // ── Suggestions while typing ──

  const cache = new Map<string, { at: number; list: Promise<string[]> }>();
  function remembered(key: string, load: () => Promise<string[]>): Promise<string[]> {
    const hit = cache.get(key);
    if (hit && now() - hit.at < 2 * 60_000) return hit.list;
    if (cache.size > 500) cache.clear();
    const fresh = load().catch(() => {
      cache.delete(key);
      return [];
    });
    cache.set(key, { at: now(), list: fresh });
    return fresh;
  }

  /** What is known in time; a slow answer is there for the next letter. */
  async function suggest(value: string, list: Promise<string[]>): Promise<Choice[]> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const names = await Promise.race([list, new Promise<string[]>((r) => (timer = setTimeout(() => r([]), SUGGEST_MS)))]);
    clearTimeout(timer);
    const q = value.trim().toLowerCase();
    return names.filter((n) => n.toLowerCase().includes(q)).slice(0, 25).map((n) => ({ name: n.slice(0, 100), value: n }));
  }

  bot.onAutocomplete('repo', 'name', ({ value, ctx }) => suggest(value, remembered(`repos:${ctx.senderId}`, () => gh.repos(ctx.senderId))));
  for (const option of ['from', 'to']) {
    bot.onAutocomplete('pr', option, ({ value, ctx }) => {
      const repo = store.chat(ctx.chatId)?.repo;
      return repo ? suggest(value, remembered(`branches:${ctx.senderId}:${repo}`, () => gh.branches(ctx.senderId, repo))) : [];
    });
  }

  // ── Clicks ──

  bot.onInteraction('*', (ctx) => {
    const [what, rawId = '', variant = ''] = (ctx.componentId ?? '').split(':');
    later(ctx, async () => {
      const x = words(ctx.chatId);
      if (what === 'show' || ACTIONS.includes(what)) {
        const ref = store.refById(ctx.chatId, Number(what === 'show' ? (ctx.values as string[] | undefined)?.[0] : rawId));
        if (!ref) return ctx.replyPrivately(x.settled);
        return what === 'show' ? showItem(ctx, ref.number, ref.repo) : propose(ctx, what as Action, ref.number, '', ref.repo);
      }
      const job = store.job(Number(rawId));
      if (!job || job.chatId !== ctx.chatId) return ctx.replyPrivately(x.settled);
      if (job.userId !== ctx.senderId) return ctx.replyPrivately(x.notYours);
      switch (what) {
        case 'go':
          return begin(ctx, job);
        case 'do':
          return confirm(ctx, job.id, variant);
        case 'edit':
          return job.state === 'ready' ? editForm(ctx, job) : ctx.replyPrivately(x.settled);
        case 'save':
          return save(ctx, job, Number(variant));
        case 'say': {
          const body = clip(((ctx.values ?? {}) as Record<string, string>).body?.trim() ?? '', 4000);
          if (!body) return;
          if (job.state !== 'ready') return ctx.replyPrivately(x.settled);
          store.setData(job.id, { ...job.data, body });
          return confirm(ctx, job.id, '');
        }
        case 'ai':
          if (!canUseAi(store.chat(ctx.chatId)) || !store.move(job.id, 'ready', 'writing')) return ctx.replyPrivately(x.settled);
          return write(ctx, job.id, job.data.body);
        case 'no':
          if (!store.move(job.id, 'ready', 'cancelled')) return ctx.replyPrivately(x.settled);
          store.finish(job.id, 'cancelled');
          return job.kind === 'issue' || job.kind === 'pull' ? show(job.id, '', ctx.isGroup) : ctx.replyPrivately(x.nothingDone);
      }
    });
  });

  bot.on('bot.removed', (e) => {
    if (e.chat_id) store.removeChat(e.chat_id);
  });
  bot.on('user.data_deletion', (e) => {
    const { user_id } = e.data as { user_id?: string };
    if (!user_id) return;
    store.forget(user_id);
    for (const key of cache.keys()) if (key.includes(user_id)) cache.delete(key);
  });

  /**
   * After a restart: a text that was being written is shown as it is, and a
   * change that was being sent is marked as uncertain, never sent again.
   */
  async function recover(): Promise<void> {
    store.dropOld(now());
    for (const job of store.interrupted()) {
      if (job.state === 'sending') store.finish(job.id, 'unsure');
      else store.move(job.id, 'writing', job.data.title ? 'ready' : 'cancelled');
      if (job.kind !== 'issue' && job.kind !== 'pull') continue;
      const isGroup = store.chat(job.chatId)?.isGroup ?? true;
      const people = await bot.api.members(job.chatId).catch(() => [] as ChatMember[]);
      const m = people.find((p) => p.user_id === job.userId);
      await show(job.id, m ? `@${m.username}` : '?', isGroup).catch(() => {});
    }
  }

  /** Resolves once everything started so far is finished. */
  async function idle(): Promise<void> {
    while (running.size) await Promise.all(running);
  }

  return { recover, idle };
}

/** What follows `/command` when it was typed without naming the options. */
function afterCommand(text: string): string {
  return text.trim().replace(/^\/\S+\s*/, '');
}

function explain(err: GitHubError, l: Lang): string {
  const x = TEXT[l];
  if (err.kind === 'busy') return x.busy;
  if (err.kind === 'unsure') return x.unsure;
  if (err.kind !== 'refused') return x.unavailable;
  const d = err.detail;
  if (d === 'repo_changed') return x.repoChanged;
  if (/bad credentials|\b401\b/i.test(d)) return x.expired;
  if (/pull request already exists/i.test(d)) return x.pullExists;
  if (/issues (?:are|has been|have been) disabled|\b410\b/i.test(d)) return x.issuesOff;
  if (/not mergeable|\b405\b|head branch was modified|sha does not match|\b409\b/i.test(d)) return x.cannotMerge;
  if (/not found|\b404\b/i.test(d)) return x.notFound;
  if (/not accessible|must have|forbidden|\b403\b/i.test(d)) return x.forbidden;
  return x.refused(clip(d.replace(/^connectors: action failed:?\s*/i, '').replace(/\s+/g, ' ').trim(), 200));
}
