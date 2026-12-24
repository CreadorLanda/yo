import { describe, expect, test } from 'bun:test';

import type { Bot } from '@zwosocial/bot';

import type { Ai } from '../src/lib/ai';
import { github } from '../src/github/bot';
import { GitHub, GitHubError, isBranch, parseRepo, type Connector } from '../src/github/github';
import { GitHubStore, JOB_TTL_MS } from '../src/github/store';
import { plainIssue, quietMentions, readable } from '../src/github/writer';

const T0 = Date.parse('2026-12-22T09:00:00Z');

type Call = { user: string; action: string; args: any };

/** A GitHub with one repository, answering in the wrappers a connector adds. */
function fakeGitHub() {
  const calls: Call[] = [];
  const linked = new Map([
    ['ana', { connected: true, granted: true, account: 'octo-ana' }],
    ['rui', { connected: true, granted: true, account: 'octo-rui' }],
  ]);
  const items = new Map<number, any>([
    [3, { number: 3, title: 'Login fails', body: '## Steps\n- open', state: 'open', user: { login: 'mia' }, labels: [{ name: 'bug' }], html_url: 'https://github.com/acme/app/issues/3' }],
    [4, { number: 4, title: 'New login', body: '', state: 'open', user: { login: 'mia' }, labels: [], pull_request: {}, html_url: 'https://github.com/acme/app/pull/4' }],
  ]);
  const pull: any = { head: { ref: 'login', sha: 'abc123' }, base: { ref: 'main' }, draft: false, merged: false, mergeable: true, mergeable_state: 'clean', additions: 5, deletions: 1, changed_files: 1 };
  const state = { fail: null as GitHubError | null, commits: ['feat: new login', 'fix: typo'], hold: null as Promise<void> | null };
  let next = 12;
  const connector: Connector = {
    status: async (user) => linked.get(user) ?? { connected: false, granted: false },
    async read(user, action, args: any) {
      calls.push({ user, action, args });
      if (action === 'GITHUB_GET_A_REPOSITORY') {
        if (args.owner !== 'acme') throw new GitHubError('refused', 'connectors: action failed: 404 Not Found');
        return { response_data: { full_name: `acme/${args.repo}`, private: false, default_branch: 'main', allow_squash_merge: true, allow_merge_commit: true, allow_rebase_merge: false } };
      }
      if (action === 'GITHUB_LIST_LABELS_FOR_A_REPOSITORY') return { labels: [{ name: 'bug' }, { name: 'design' }] };
      if (action === 'GITHUB_LIST_BRANCHES') return { branches: [{ name: 'main' }, { name: 'login' }] };
      if (action === 'GITHUB_LIST_REPOSITORIES_FOR_THE_AUTHENTICATED_USER') return [{ full_name: 'acme/app' }, { full_name: 'acme/site' }];
      if (action === 'GITHUB_LIST_REPOSITORY_ISSUES') return { issues: [...items.values()].filter((i) => i.state === 'open') };
      if (action === 'GITHUB_LIST_PULL_REQUESTS') return { data: [{ ...items.get(4), ...pull }] };
      if (action === 'GITHUB_GET_AN_ISSUE') {
        const i = items.get(args.issue_number);
        if (!i) throw new GitHubError('refused', '404 Not Found');
        return { data: i };
      }
      if (action === 'GITHUB_GET_A_PULL_REQUEST') return { ...items.get(args.pull_number), ...pull };
      if (action === 'GITHUB_COMPARE_TWO_COMMITS') {
        return { total_commits: state.commits.length, commits: state.commits.map((m) => ({ sha: 'x', commit: { message: `${m}\n\nlong body` } })), files: [{ filename: 'src/login.ts', additions: 5, deletions: 1, patch: 'SECRET CODE' }] };
      }
      throw new Error(`unexpected read ${action}`);
    },
    async write(user, action, args: any) {
      calls.push({ user, action, args });
      await state.hold;
      if (state.fail) throw state.fail;
      if (action === 'GITHUB_UPDATE_AN_ISSUE') items.get(args.issue_number).state = args.state;
      return action.startsWith('GITHUB_CREATE_A') && !action.endsWith('COMMENT') ? { data: { number: next++ } } : {};
    },
  };
  const writes = () => calls.filter((c) => /CREATE|UPDATE|MERGE/.test(c.action));
  return { connector, calls, writes, linked, items, pull, state };
}

function fakeAi() {
  const asked: { system: string; input: any }[] = [];
  const state = { fail: false, answer: { title: 'Send button disappears', body: 'Tell @rui.\n\n## Steps\n- write a long message', labels: ['BUG', 'made-up'] } as Record<string, unknown> };
  const ai: Ai = {
    provider: 'FakeAI',
    async json(system, input) {
      asked.push({ system, input });
      if (state.fail) throw new Error('HTTP 429');
      return { data: state.answer, model: 'fake-1' };
    },
  };
  return { ai, asked, state };
}

function harness(o: { ai?: boolean; perDay?: number; group?: boolean } = {}) {
  const commands = new Map<string, Function>();
  const suggestions = new Map<string, Function>();
  const events = new Map<string, Function>();
  let click: Function = () => {};
  const sent: { id: number; reply: any }[] = [];
  const edits: { id: number; reply: any }[] = [];
  /** The last thing shown in the chat, sent or edited. */
  let shown: any;
  const privately: { to: string; reply: any }[] = [];
  const list = [
    { user_id: 'ana', username: 'ana', display_name: 'Ana', is_bot: false, role: 'admin' },
    { user_id: 'rui', username: 'rui', display_name: 'Rui', is_bot: false, role: 'member' },
    { user_id: 'eva', username: 'eva', display_name: 'Eva', is_bot: false, role: 'member' },
  ];
  const send = async (_chat: string, reply: unknown) => {
    const id = 100 + sent.length;
    sent.push({ id, reply });
    shown = reply;
    return { id };
  };
  const bot = {
    command: (n: string, h: Function) => commands.set(n, h),
    onInteraction: (_: string, h: Function) => void (click = h),
    onAutocomplete: (c: string, opt: string, h: Function) => suggestions.set(`${c}:${opt}`, h),
    on: (t: string, h: Function) => events.set(t, h),
    send,
    edit: async (_c: string, id: number, reply: unknown) => {
      edits.push({ id, reply });
      shown = reply;
    },
    api: { members: async () => list },
  } as unknown as Bot;
  const gh = fakeGitHub();
  const ai = fakeAi();
  const store = new GitHubStore(':memory:');
  const clock = { t: T0 };
  const wired = github(bot, store, { github: new GitHub(gh.connector), ai: o.ai === false ? null : ai.ai, defaultLang: 'en', username: () => 'github_bot', linkHost: 'https://zwosocial.com/', aiPerDay: o.perDay ?? 5, now: () => clock.t });
  const isGroup = o.group ?? true;
  const ctx = (senderId: string, extra: object) => ({ chatId: 'g', senderId, isGroup, text: '', reply: (r: unknown) => send('g', r), replyPrivately: async (reply: unknown) => void privately.push({ to: senderId, reply }), ...extra });
  const run = async (who: string, name: string, options: Record<string, string> = {}, text = `/${name}`) => {
    await commands.get(name)!(ctx(who, { text, command: { name, options } }));
    await wired.idle();
  };
  const press = async (who: string, componentId: string, values?: unknown) => {
    click(ctx(who, { componentId, values }));
    await wired.idle();
  };
  const link = () => run('ana', 'repo', { name: 'acme/app' });
  const card = () => shown;
  const ids = (reply: any): string[] => (reply.components ?? []).flat().map((c: any) => c.id ?? c.url);
  return { run, press, link, card, ids, sent, edits, privately, store, gh, ai, clock, events, suggestions, list, ctx, ...wired };
}

describe('setting up', () => {
  test('an admin links a repository they can see, and the chat is told where the text goes', async () => {
    const h = harness();
    await h.run('ana', 'repo', { name: 'https://github.com/acme/app.git' });
    expect(h.store.chat('g')).toMatchObject({ repo: 'acme/app', isPrivate: false, defaultBranch: 'main', mergeMethods: ['squash', 'merge'], who: 'everyone', ai: true });
    expect(h.sent[0].reply.card.description).toContain('FakeAI');
    expect(h.sent[0].reply.card.fields[0].value).toContain('public');
  });

  test('refuses members, bad names and repositories the person cannot see', async () => {
    const h = harness();
    await h.run('rui', 'repo', { name: 'acme/app' });
    await h.run('ana', 'repo', { name: 'not a repo' });
    await h.run('ana', 'repo', { name: 'other/secret' });
    expect(h.store.chat('g')).toBeNull();
    expect(h.privately.map((p) => p.reply)).toEqual(['Only group admins can change this.', 'That does not look like a repository. Write it as owner/name.', 'GitHub cannot find it, or your account cannot see it.']);
  });

  test('anyone can set it up in a direct chat; off forgets it', async () => {
    const h = harness({ group: false });
    await h.run('rui', 'repo', {}, '/repo acme/app');
    expect(h.store.chat('g')?.repo).toBe('acme/app');
    await h.run('rui', 'repo', { name: 'off' });
    expect(h.store.chat('g')).toBeNull();
  });

  test('suggests repositories and branches of the person who is typing', async () => {
    const h = harness();
    await h.link();
    expect(await h.suggestions.get('repo:name')!({ value: 'SITE', ctx: h.ctx('ana', {}) })).toEqual([{ name: 'acme/site', value: 'acme/site' }]);
    expect(await h.suggestions.get('pr:from')!({ value: 'log', ctx: h.ctx('rui', {}) })).toEqual([{ name: 'login', value: 'login' }]);
    expect(h.gh.calls.at(-1)!.user).toBe('rui');
  });
});

describe('/issue', () => {
  test('the AI writes a draft; nothing reaches GitHub until its author confirms, with their own account', async () => {
    const h = harness();
    await h.link();
    await h.run('rui', 'issue', { text: 'the send button disappears' });
    expect(h.gh.writes()).toHaveLength(0);
    // One message: first "writing", then the draft in its place.
    expect(h.sent.at(-1)!.reply.card.description).toBe('Writing the description…');
    expect(h.edits.at(-1)!.id).toBe(h.sent.at(-1)!.id);
    const draft = h.card();
    expect(draft.card.title).toBe('Send button disappears');
    expect(draft.card.description).toBe('Tell @rui.\n\nSteps\n• write a long message');
    expect(draft.card.footer).toBe('Written by AI (FakeAI). Check it before creating. Only @rui can create it.');
    expect(h.ids(draft)).toEqual(['do:1', 'edit:1', 'ai:1', 'no:1']);

    await h.press('ana', 'do:1');
    expect(h.privately.at(-1)).toEqual({ to: 'ana', reply: 'Only the person who started this can use these buttons.' });
    expect(h.gh.writes()).toHaveLength(0);

    await h.press('rui', 'do:1');
    // An unknown label is dropped, and a chat @name does not notify a stranger on GitHub.
    expect(h.gh.writes()).toEqual([
      { user: 'rui', action: 'GITHUB_CREATE_AN_ISSUE', args: { owner: 'acme', repo: 'app', title: 'Send button disappears', body: 'Tell `@rui`.\n\n## Steps\n- write a long message', labels: ['bug'] } },
    ]);
    expect(h.card().card.title).toBe('#12 Send button disappears');
    expect(h.ids(h.card())).toEqual(['comment:1', 'close:1', 'https://github.com/acme/app/issues/12']);
    // What it said is not kept once it is on GitHub.
    expect(h.store.job(1)).toMatchObject({ state: 'done', data: { number: 12 } });
  });

  test('two taps create one issue', async () => {
    const h = harness({ ai: false });
    await h.link();
    await h.run('ana', 'issue', { text: 'x is broken' });
    let release = () => {};
    h.gh.state.hold = new Promise((r) => (release = r));
    const first = h.press('ana', 'do:1');
    const second = h.press('ana', 'do:1');
    release();
    await Promise.all([first, second]);
    expect(h.gh.writes()).toHaveLength(1);
    expect(h.privately.at(-1)!.reply).toBe('This was already dealt with.');
  });

  test('no answer from GitHub is not a failure: it says so and does not send again', async () => {
    const h = harness({ ai: false });
    await h.link();
    await h.run('ana', 'issue', { text: 'x is broken' });
    h.gh.state.fail = new GitHubError('unsure');
    await h.press('ana', 'do:1');
    expect(h.card().card.description).toContain('It may have happened');
    expect(h.ids(h.card())).toEqual(['https://github.com/acme/app/issues']);
    h.gh.state.fail = null;
    await h.press('ana', 'do:1');
    expect(h.gh.writes()).toHaveLength(1);
  });

  test('a refusal keeps the text, so it can be tried again', async () => {
    const h = harness({ ai: false });
    await h.link();
    await h.run('ana', 'issue', { text: 'x is broken' });
    h.gh.state.fail = new GitHubError('refused', 'connectors: action failed: 403 Resource not accessible');
    await h.press('ana', 'do:1');
    expect(h.privately.at(-1)!.reply).toBe('Your GitHub account is not allowed to do this here.');
    expect(h.ids(h.card())).toContain('do:1');
    h.gh.state.fail = null;
    await h.press('ana', 'do:1');
    expect(h.store.job(1)!.state).toBe('done');
  });

  test('editing starts from the current text, and an old form cannot undo a newer one', async () => {
    const h = harness();
    await h.link();
    await h.run('ana', 'issue', { text: 'the button' });
    await h.press('ana', 'edit:1');
    const form = h.privately.at(-1)!.reply.components[0][0];
    expect(form.fields.map((f: any) => f.value)).toEqual(['Send button disappears', 'Tell `@rui`.\n\n## Steps\n- write a long message']);
    await h.press('ana', form.id, { title: '', body: 'My own words, for @mia' });
    expect(h.card().card).toMatchObject({ title: 'Send button disappears', description: 'My own words, for @mia', footer: 'Only @ana can create it.' });
    await h.press('ana', form.id, { title: 'Late', body: 'late' });
    expect(h.privately.at(-1)!.reply).toContain('Tap Edit again');
    await h.press('ana', 'do:1');
    expect(h.gh.writes()[0].args.body).toBe('My own words, for @mia');
  });

  test('without AI, over the daily share, or when it fails, the person’s words are used', async () => {
    const off = harness();
    await off.link();
    await off.run('ana', 'repo', { ai: 'off' });
    await off.run('ana', 'issue', { text: 'The list is empty. Reload fixes it.' });
    expect(off.ai.asked).toHaveLength(0);
    expect(off.card().card).toMatchObject({ title: 'The list is empty', description: 'The list is empty. Reload fixes it.' });
    expect(off.ids(off.card())).not.toContain('ai:1');

    const h = harness({ perDay: 1 });
    await h.link();
    h.ai.state.fail = true;
    await h.run('ana', 'issue', { text: 'first' });
    expect(h.card().card).toMatchObject({ title: 'first', footer: 'The AI did not answer, so this is your own text. Only @ana can create it.' });
    await h.run('ana', 'issue', { text: 'second' });
    expect(h.ai.asked).toHaveLength(1);
    expect(h.card().card.footer).toContain('You have used today’s AI requests');
    // The share is each person's, and starts again the next day.
    h.ai.state.fail = false;
    await h.run('rui', 'issue', { text: 'third' });
    h.clock.t += 24 * 3600_000;
    await h.run('ana', 'issue', { text: 'fourth' });
    expect(h.ai.asked).toHaveLength(3);
  });

  test('writing again keeps the draft when the AI fails', async () => {
    const h = harness();
    await h.link();
    await h.run('ana', 'issue', { text: 'the button' });
    h.ai.state.fail = true;
    await h.press('ana', 'ai:1');
    expect(h.ai.asked.at(-1)!.input.previous).toContain('write a long message');
    expect(h.card().card).toMatchObject({ title: 'Send button disappears', footer: 'The AI did not answer, so the text stays as it was. Only @ana can create it.' });
  });

  test('cancel forgets the text', async () => {
    const h = harness({ ai: false });
    await h.link();
    await h.run('ana', 'issue', { text: 'secret plan' });
    await h.press('ana', 'no:1');
    expect(h.store.job(1)).toMatchObject({ state: 'cancelled', data: {} });
    await h.press('ana', 'do:1');
    expect(h.gh.writes()).toHaveLength(0);
  });
});

describe('authorization', () => {
  test('someone without a linked account is asked for it, and their issue waits', async () => {
    const h = harness({ ai: false });
    await h.link();
    await h.run('eva', 'issue', { text: 'it crashes' });
    expect(h.gh.calls.filter((c) => c.user === 'eva')).toHaveLength(0);
    const ask = h.privately.at(-1)!;
    expect(ask.to).toBe('eva');
    expect(h.ids(ask.reply)).toEqual(['https://zwosocial.com/b/github_bot?connect=github', 'go:1']);
    // Linked, but this bot is not allowed yet.
    h.gh.linked.set('eva', { connected: true, granted: false, account: '' });
    await h.press('eva', 'go:1');
    expect(h.privately.at(-1)!.reply.text).toBe('Let this bot use your GitHub account');
    h.gh.linked.set('eva', { connected: true, granted: true, account: 'octo-eva' });
    await h.press('eva', 'go:1');
    await h.press('eva', 'do:1');
    expect(h.gh.writes()[0]).toMatchObject({ user: 'eva', args: { title: 'it crashes' } });
  });

  test('when only admins may write, a member may still look', async () => {
    const h = harness({ ai: false });
    await h.link();
    await h.run('ana', 'repo', { who: 'admins' });
    await h.run('rui', 'issue', { text: 'x' });
    await h.run('rui', 'gh', { action: 'close', number: '3' });
    expect(h.privately.map((p) => p.reply)).toEqual(Array(2).fill('In this group only admins and moderators can change things on GitHub.'));
    await h.run('rui', 'gh', { action: 'issues' });
    expect(h.sent.at(-1)!.reply.card.description).toBe('#3 Login fails');
  });

  test('a role lost after the draft counts when confirming', async () => {
    const h = harness({ ai: false });
    await h.link();
    await h.run('ana', 'repo', { who: 'admins' });
    await h.run('ana', 'issue', { text: 'x is broken' });
    h.list[0].role = 'member';
    await h.press('ana', 'do:1');
    expect(h.gh.writes()).toHaveLength(0);
  });

  test('a draft for one repository is not sent to another', async () => {
    const h = harness({ ai: false });
    await h.link();
    await h.run('ana', 'issue', { text: 'x is broken' });
    await h.run('ana', 'gh', { action: 'show', number: '3' });
    await h.run('ana', 'repo', { name: 'acme/site' });
    await h.press('ana', 'do:1');
    await h.press('ana', 'close:1');
    expect(h.gh.writes()).toHaveLength(0);
    expect(h.privately.at(-1)!.reply).toContain('another repository');
  });
});

describe('/pr', () => {
  test('describes the branch from commit subjects and file names, never the code', async () => {
    const h = harness();
    await h.link();
    h.ai.state.answer = { title: 'Add the new login', body: 'Adds the new login.' };
    await h.run('ana', 'pr', { from: 'login' });
    expect(JSON.stringify(h.ai.asked[0])).not.toContain('SECRET CODE');
    expect(h.ai.asked[0].input).toMatchObject({ branch: 'login', into: 'main', commits: ['feat: new login', 'fix: typo'], files: ['src/login.ts (+5 -1)'] });
    expect(h.card().card.fields.map((f: any) => f.value)).toEqual(['acme/app (public, anyone can read it)', 'login → main', '2 commits, 1 file, +5 −1']);
    await h.press('ana', 'do:1:draft');
    expect(h.gh.writes()[0]).toMatchObject({ action: 'GITHUB_CREATE_A_PULL_REQUEST', args: { head: 'login', base: 'main', draft: true, title: 'Add the new login' } });
    expect(h.ids(h.card())).toEqual(['merge:1', 'comment:1', 'close:1', 'https://github.com/acme/app/pull/12']);
  });

  test('refuses a branch with nothing new and names that are not branches', async () => {
    const h = harness();
    await h.link();
    h.gh.state.commits = [];
    await h.run('ana', 'pr', { from: 'login' });
    await h.run('ana', 'pr', { from: 'a...b' });
    await h.run('ana', 'pr', {}, '/pr main');
    expect(h.privately.map((p) => p.reply)).toEqual(['login has no commits that main does not have.', 'That is not a valid branch name.', 'Choose two different branches.']);
    expect(h.sent).toHaveLength(1); // only the /repo answer
  });
});

describe('/gh', () => {
  test('close asks first, then everyone sees it closed, with a way back', async () => {
    const h = harness();
    await h.link();
    await h.run('rui', 'gh', {}, '/gh close #3');
    const ask = h.privately.at(-1)!.reply;
    expect(ask).toMatchObject({ text: 'Close #3?', card: { title: 'Login fails', footer: 'acme/app. As @octo-rui on GitHub.' } });
    expect(h.gh.writes()).toHaveLength(0);
    await h.press('rui', 'do:1:not_planned');
    expect(h.gh.writes()[0].args).toMatchObject({ issue_number: 3, state: 'closed', state_reason: 'not_planned' });
    expect(h.sent.at(-1)!.reply).toMatchObject({ text: 'Closed by @rui', card: { title: '#3 Login fails' } });
    await h.press('ana', h.ids(h.sent.at(-1)!.reply)[0]); // reopen:1
    await h.press('ana', 'do:2');
    expect(h.gh.writes().at(-1)).toMatchObject({ user: 'ana', args: { issue_number: 3, state: 'open' } });
  });

  test('merge sends the commit that was shown, by a method the repository allows', async () => {
    const h = harness();
    await h.link();
    await h.run('ana', 'gh', { action: 'merge', number: '4' });
    expect(h.ids(h.privately.at(-1)!.reply)).toEqual(['do:1:squash', 'do:1:merge', 'no:1']);
    await h.press('ana', 'do:1:squash');
    expect(h.gh.writes()[0]).toMatchObject({ action: 'GITHUB_MERGE_A_PULL_REQUEST', args: { pull_number: 4, sha: 'abc123', merge_method: 'squash' } });
  });

  test('what cannot be done is said before asking', async () => {
    const h = harness();
    await h.link();
    await h.run('ana', 'gh', { action: 'merge', number: '3' });
    h.gh.pull.draft = true;
    await h.run('ana', 'gh', { action: 'merge', number: '4' });
    Object.assign(h.gh.pull, { draft: false, mergeable: false });
    await h.run('ana', 'gh', { action: 'merge', number: '4' });
    await h.run('ana', 'gh', { action: 'reopen', number: '3' });
    await h.run('ana', 'gh', { action: 'close', number: '99' });
    await h.run('ana', 'gh', { action: 'close' });
    expect(h.privately.map((p) => p.reply)).toEqual([
      '#3 is an issue. Only pull requests can be merged.',
      '#4 is still a draft. Mark it as ready on GitHub first.',
      '#4 has conflicts. Solve them before merging.',
      '#3 is already open.',
      'GitHub cannot find it, or your account cannot see it.',
      'Say which one, like /gh action:close number:12.',
    ]);
  });

  test('comments, from the command or from the button’s form', async () => {
    const h = harness();
    await h.link();
    await h.run('ana', 'gh', { action: 'comment', number: '3', text: 'On it' });
    expect(h.gh.writes()).toHaveLength(0);
    await h.press('ana', 'do:1');
    await h.press('rui', h.ids(h.sent.at(-1)!.reply)[0]); // comment:1
    const form = h.privately.at(-1)!.reply.components[0][0];
    expect(form).toMatchObject({ type: 'form', fields: [{ required: true, multiline: true }] });
    await h.press('rui', form.id, { body: 'Thanks' });
    expect(h.gh.writes().map((c) => [c.user, c.args.body])).toEqual([['ana', 'On it'], ['rui', 'Thanks']]);
  });

  test('the list opens one, with its state', async () => {
    const h = harness();
    await h.link();
    await h.run('ana', 'gh', { action: 'prs' });
    const menu = h.sent.at(-1)!.reply.components[0][0];
    await h.press('rui', 'show', [menu.options[0].value]);
    expect(h.sent.at(-1)!.reply.card).toMatchObject({ title: '#4 New login', fields: [{ value: 'open' }, { value: '@mia' }, { value: 'login → main' }] });
  });
});

describe('restarts and privacy', () => {
  test('after a restart a text is shown as it was, and a change being sent is never repeated', async () => {
    const h = harness({ ai: false });
    await h.link();
    await h.run('ana', 'issue', { text: 'one' });
    await h.run('ana', 'issue', { text: 'two' });
    h.store.move(1, 'ready', 'writing');
    h.store.move(2, 'ready', 'sending');
    await h.recover();
    expect(h.store.job(1)!.state).toBe('ready');
    expect(h.store.job(2)).toMatchObject({ state: 'unsure', data: {} });
    expect(h.gh.writes()).toHaveLength(0);
  });

  test('old drafts go, and a deletion request leaves nothing of the person', async () => {
    const h = harness({ ai: false });
    await h.link();
    await h.run('ana', 'issue', { text: 'one' });
    h.clock.t += JOB_TTL_MS + 1;
    await h.run('ana', 'issue', { text: 'two' });
    expect(h.store.job(1)).toBeNull();
    await h.events.get('user.data_deletion')!({ data: { user_id: 'ana' } });
    expect(h.store.job(2)).toBeNull();
    expect(h.store.chat('g')).toMatchObject({ repo: 'acme/app', linkedBy: null });
    await h.events.get('bot.removed')!({ chat_id: 'g' });
    expect(h.store.chat('g')).toBeNull();
  });

  test('in Portuguese too', async () => {
    const h = harness({ ai: false });
    await h.link();
    await h.run('ana', 'repo', { lang: 'pt' });
    await h.run('ana', 'gh', { action: 'close', number: '3' });
    expect(h.privately.at(-1)!.reply).toMatchObject({ text: 'Fechar #3?', card: { footer: 'acme/app. Como @octo-ana no GitHub.' } });
  });
});

test('names, mentions and Markdown', () => {
  expect(['a/b', 'github.com/a/b/', 'https://github.com/a/b.git', 'a', 'a/b/c', 'a/..', 'a b/c'].map(parseRepo)).toEqual(['a/b', 'a/b', 'a/b', null, null, null, null]);
  expect(['main', 'feat/x-1', 'a..b', 'a b', '-x', 'a:b', ''].map(isBranch)).toEqual([true, true, false, false, false, false, false]);
  expect(quietMentions('@ana and me@mail.com, (@rui) `@x` a/@b')).toBe('`@ana` and me@mail.com, (`@rui`) `@x` a/@b');
  expect(readable('# T\n- [ ] a\n* b\n**c** `d`')).toBe('T\n☐ a\n• b\nc d');
  expect(plainIssue({ notes: 'It fails on v1.2.3 every time', labels: [] }).title).toBe('It fails on v1.2.3 every time');
});
