import { ApiClient, ApiError } from '@zwosocial/bot';

/**
 * GitHub, as one person. Every call names who it is for, and the ZwoSocial
 * server runs it with the account that person linked, if they let this bot in
 * (#337). The bot never holds a token, and GitHub decides what each person
 * may do.
 */
export interface Connector {
  status(userId: string): Promise<AccountStatus>;
  read(userId: string, action: string, args: Record<string, unknown>): Promise<unknown>;
  /** Changes something, so it is sent once and never retried. */
  write(userId: string, action: string, args: Record<string, unknown>): Promise<unknown>;
}

export type AccountStatus = { connected: boolean; granted: boolean; account?: string };

/**
 * - `account`: not linked, or this bot is not allowed to use it.
 * - `refused`: GitHub said no, and nothing changed; `detail` is its answer.
 * - `busy`: too many requests, nothing changed.
 * - `unsure`: a change was sent and no answer came back. It may have happened.
 * - `unavailable`: could not ask.
 */
export type FailureKind = 'account' | 'refused' | 'busy' | 'unsure' | 'unavailable';

export class GitHubError extends Error {
  constructor(
    readonly kind: FailureKind,
    readonly detail = '',
  ) {
    super(detail ? `${kind}: ${detail}` : kind);
  }
}

function failure(err: unknown, write: boolean): GitHubError {
  if (err instanceof ApiError) {
    if (err.code === 'not_connected' || err.code === 'not_granted') return new GitHubError('account');
    if (err.status === 422) return new GitHubError('refused', err.detail ?? '');
    if (err.status === 429) return new GitHubError('busy');
    if (err.status < 500 || err.status === 503) return new GitHubError('unavailable', err.code);
  }
  return new GitHubError(write ? 'unsure' : 'unavailable', err instanceof ApiError ? err.code : 'no_answer');
}

/** The connector behind the Bot API's `/integrations` calls. */
export function serverConnector(apiUrl: string, token: string): Connector {
  // The SDK's client retries a 5xx. That is right for reading and would open
  // the same issue twice for a change whose answer was lost.
  const reads = new ApiClient(apiUrl, token, 1);
  const writes = new ApiClient(apiUrl, token, 0);
  const execute = async (client: ApiClient, userId: string, action: string, args: Record<string, unknown>, write: boolean) => {
    try {
      const res = await client.request<{ data: unknown }>('POST', '/integrations/github/execute', { user_id: userId, action, arguments: args });
      return res.data;
    } catch (err) {
      throw failure(err, write);
    }
  };
  return {
    async status(userId) {
      try {
        return await reads.request<AccountStatus>('GET', `/integrations/github/users/${encodeURIComponent(userId)}`);
      } catch (err) {
        throw failure(err, false);
      }
    },
    read: (userId, action, args) => execute(reads, userId, action, args, false),
    write: (userId, action, args) => execute(writes, userId, action, args, true),
  };
}

// ── Reading what comes back ─────────────────────────────────────────────────

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

/** Walks a value from the outside in. The connector wraps GitHub's answer, and not always the same way. */
function* nested(root: unknown): Generator<unknown> {
  const queue: unknown[] = [root];
  while (queue.length) {
    const v = queue.shift();
    yield v;
    if (Array.isArray(v)) queue.push(...v);
    else if (isObj(v)) queue.push(...Object.values(v));
  }
}

function findObject(root: unknown, ...keys: string[]): Obj | null {
  for (const v of nested(root)) if (isObj(v) && keys.every((k) => v[k] !== undefined && v[k] !== null)) return v;
  return null;
}

function findList(root: unknown, key: string): Obj[] {
  for (const v of nested(root)) if (Array.isArray(v) && isObj(v[0]) && v[0][key] !== undefined) return v.filter(isObj);
  return [];
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const names = (v: unknown) => (Array.isArray(v) ? v.map((l) => (isObj(l) ? str(l.name) : str(l))).filter(Boolean) : []);

// ── What the bot works with ─────────────────────────────────────────────────

export type MergeMethod = 'merge' | 'squash' | 'rebase';

export type Repo = { fullName: string; isPrivate: boolean; defaultBranch: string; mergeMethods: MergeMethod[] };

export type Item = {
  number: number;
  title: string;
  body: string;
  open: boolean;
  author: string;
  labels: string[];
  isPull: boolean;
};

export type Pull = Item & {
  from: string;
  to: string;
  draft: boolean;
  merged: boolean;
  /** GitHub works this out after a push, so it can be unknown. */
  mergeable: boolean | null;
  /** 'blocked' while required checks or reviews are missing. */
  mergeState: string;
  sha: string;
  additions: number;
  deletions: number;
  files: number;
};

export type Comparison = { commits: string[]; files: { name: string; additions: number; deletions: number }[]; total: number };

const REPO = /^([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100})$/;

/** `owner/name`, or the address of a repository on GitHub, as `owner/name`. */
export function parseRepo(raw: string): string | null {
  const s = raw
    .trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '')
    .replace(/\/+$/, '')
    .replace(/\.git$/i, '');
  const m = REPO.exec(s);
  return m && !/^\.+$/.test(m[2]) ? `${m[1]}/${m[2]}` : null;
}

/** A branch name git accepts, so it cannot change what a comparison compares. */
export function isBranch(s: string): boolean {
  return s.length > 0 && s.length <= 200 && !/[\s~^:?*[\\]|\.\.|^[-/]|\/$/.test(s);
}

export function itemUrl(repo: string, number: number, isPull: boolean): string {
  if (!number) return `https://github.com/${repo}/${isPull ? 'pulls' : 'issues'}`;
  return `https://github.com/${repo}/${isPull ? 'pull' : 'issues'}/${number}`;
}

function toItem(o: Obj): Item {
  return {
    number: num(o.number),
    title: str(o.title),
    body: str(o.body),
    open: str(o.state) !== 'closed',
    author: isObj(o.user) ? str(o.user.login) : '',
    labels: names(o.labels),
    isPull: isObj(o.pull_request) || str(o.html_url).includes('/pull/'),
  };
}

export class GitHub {
  constructor(private readonly connector: Connector) {}

  status(user: string): Promise<AccountStatus> {
    return this.connector.status(user);
  }

  private at(repo: string, extra: Obj = {}): Obj {
    const [owner, name] = repo.split('/');
    return { owner, repo: name, ...extra };
  }

  private one(data: unknown, ...keys: string[]): Obj {
    const o = findObject(data, ...keys);
    if (!o) throw new GitHubError('unavailable', 'unexpected_answer');
    return o;
  }

  async repo(user: string, repo: string): Promise<Repo> {
    const o = this.one(await this.connector.read(user, 'GITHUB_GET_A_REPOSITORY', this.at(repo)), 'full_name');
    const allowed = { squash: o.allow_squash_merge, merge: o.allow_merge_commit, rebase: o.allow_rebase_merge };
    const methods = (['squash', 'merge', 'rebase'] as const).filter((m) => allowed[m] === true);
    return {
      fullName: parseRepo(str(o.full_name)) ?? repo,
      // Unless GitHub says it is public, treat it as private.
      isPrivate: o.private !== false,
      defaultBranch: str(o.default_branch) || 'main',
      mergeMethods: methods.length ? methods : ['merge'],
    };
  }

  async repos(user: string): Promise<string[]> {
    const data = await this.connector.read(user, 'GITHUB_LIST_REPOSITORIES_FOR_THE_AUTHENTICATED_USER', { per_page: 100, sort: 'pushed' });
    return findList(data, 'full_name').map((o) => str(o.full_name)).filter(Boolean);
  }

  async branches(user: string, repo: string): Promise<string[]> {
    const data = await this.connector.read(user, 'GITHUB_LIST_BRANCHES', this.at(repo, { per_page: 100 }));
    return findList(data, 'name').map((o) => str(o.name)).filter(Boolean);
  }

  async labels(user: string, repo: string): Promise<string[]> {
    const data = await this.connector.read(user, 'GITHUB_LIST_LABELS_FOR_A_REPOSITORY', this.at(repo, { per_page: 100 }));
    return findList(data, 'name').map((o) => str(o.name)).filter(Boolean);
  }

  async list(user: string, repo: string, kind: 'issues' | 'pulls'): Promise<Item[]> {
    if (kind === 'pulls') {
      const data = await this.connector.read(user, 'GITHUB_LIST_PULL_REQUESTS', this.at(repo, { state: 'open', per_page: 25 }));
      return findList(data, 'number').map((o) => ({ ...toItem(o), isPull: true }));
    }
    // GitHub lists pull requests among the issues.
    const data = await this.connector.read(user, 'GITHUB_LIST_REPOSITORY_ISSUES', this.at(repo, { state: 'open', per_page: 50 }));
    return findList(data, 'number').map(toItem).filter((i) => !i.isPull);
  }

  /** An issue or a pull request: GitHub numbers them together. */
  async item(user: string, repo: string, number: number): Promise<Item | Pull> {
    const item = toItem(this.one(await this.connector.read(user, 'GITHUB_GET_AN_ISSUE', this.at(repo, { issue_number: number })), 'number', 'title'));
    return item.isPull ? this.pull(user, repo, number) : item;
  }

  async pull(user: string, repo: string, number: number): Promise<Pull> {
    const o = this.one(await this.connector.read(user, 'GITHUB_GET_A_PULL_REQUEST', this.at(repo, { pull_number: number })), 'number', 'title');
    const head = isObj(o.head) ? o.head : {};
    const base = isObj(o.base) ? o.base : {};
    return {
      ...toItem(o),
      isPull: true,
      from: str(head.ref),
      to: str(base.ref),
      draft: o.draft === true,
      merged: o.merged === true || !!str(o.merged_at),
      mergeable: typeof o.mergeable === 'boolean' ? o.mergeable : null,
      mergeState: str(o.mergeable_state),
      sha: str(head.sha),
      additions: num(o.additions),
      deletions: num(o.deletions),
      files: num(o.changed_files),
    };
  }

  /** What `head` has that `base` does not: commit subjects and changed files, never their content. */
  async compare(user: string, repo: string, base: string, head: string): Promise<Comparison> {
    const data = await this.connector.read(user, 'GITHUB_COMPARE_TWO_COMMITS', this.at(repo, { basehead: `${base}...${head}`, per_page: 100 }));
    const commits = findList(data, 'commit').map((c) => str(isObj(c.commit) ? c.commit.message : '').split('\n')[0].trim()).filter(Boolean);
    const files = findList(data, 'filename').map((f) => ({ name: str(f.filename), additions: num(f.additions), deletions: num(f.deletions) }));
    return { commits, files, total: num(findObject(data, 'total_commits')?.total_commits) || commits.length };
  }

  // ── Changes ──

  /** Returns the new issue's number, or 0 when the answer does not say. */
  async createIssue(user: string, repo: string, i: { title: string; body: string; labels: string[] }): Promise<number> {
    const data = await this.connector.write(user, 'GITHUB_CREATE_AN_ISSUE', this.at(repo, { title: i.title, body: i.body, ...(i.labels.length ? { labels: i.labels } : {}) }));
    return num(findObject(data, 'number')?.number);
  }

  async createPull(user: string, repo: string, p: { title: string; body: string; from: string; to: string; draft: boolean }): Promise<number> {
    const data = await this.connector.write(user, 'GITHUB_CREATE_A_PULL_REQUEST', this.at(repo, { title: p.title, body: p.body, head: p.from, base: p.to, draft: p.draft }));
    return num(findObject(data, 'number')?.number);
  }

  /** Closes or reopens. To GitHub a pull request is also an issue, so one call serves both. */
  async setState(user: string, repo: string, number: number, open: boolean, reason?: 'completed' | 'not_planned'): Promise<void> {
    await this.connector.write(user, 'GITHUB_UPDATE_AN_ISSUE', this.at(repo, { issue_number: number, state: open ? 'open' : 'closed', ...(reason ? { state_reason: reason } : {}) }));
  }

  /** Merges only the commit the person was shown: `sha` makes GitHub refuse if someone pushed since. */
  async merge(user: string, repo: string, number: number, sha: string, method: MergeMethod): Promise<void> {
    await this.connector.write(user, 'GITHUB_MERGE_A_PULL_REQUEST', this.at(repo, { pull_number: number, merge_method: method, ...(sha ? { sha } : {}) }));
  }

  async comment(user: string, repo: string, number: number, body: string): Promise<void> {
    await this.connector.write(user, 'GITHUB_CREATE_AN_ISSUE_COMMENT', this.at(repo, { issue_number: number, body }));
  }
}
