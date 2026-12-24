import { Database } from 'bun:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import type { Lang } from '../lib/time';
import type { MergeMethod } from './github';

export type Who = 'everyone' | 'admins';

export type Chat = {
  chatId: string;
  isGroup: boolean;
  repo: string;
  isPrivate: boolean;
  defaultBranch: string;
  mergeMethods: MergeMethod[];
  who: Who;
  ai: boolean;
  lang: Lang;
  linkedBy: string | null;
};

export type JobKind = 'issue' | 'pull' | 'close' | 'reopen' | 'merge' | 'comment';

/**
 * - `waiting`: for the person to link their account.
 * - `writing`: the text is being written.
 * - `ready`: shown, waiting for the person to confirm.
 * - `sending`: confirmed. Only one confirmation gets a job here.
 * - `done`, `cancelled`, and `unsure`: sent, with no answer back.
 */
export type JobState = 'waiting' | 'writing' | 'ready' | 'sending' | 'done' | 'cancelled' | 'unsure';

export type JobData = {
  title?: string;
  body?: string;
  labels?: string[];
  /** What the person asked for, kept to write the text again. */
  notes?: string;
  /** A title the person set, which the AI must keep. */
  ownTitle?: string;
  /** The model that wrote the text; empty when a person did. */
  model?: string;
  /** The AI was asked and could not write it. */
  aiFailed?: 'limit' | 'error';
  from?: string;
  to?: string;
  draft?: boolean;
  commits?: string[];
  commitTotal?: number;
  files?: { name: string; additions: number; deletions: number }[];
  number?: number;
  isPull?: boolean;
  sha?: string;
};

export type Job = {
  id: number;
  chatId: string;
  userId: string;
  kind: JobKind;
  state: JobState;
  repo: string;
  data: JobData;
  messageId: number | null;
  /** Goes up with every change, so an old form cannot overwrite a newer text. */
  rev: number;
  createdAt: number;
};

/** One issue or pull request shown in a chat, so its buttons keep naming the same one. */
export type Ref = { id: number; chatId: string; repo: string; number: number; isPull: boolean };

type ChatRow = {
  chat_id: string;
  is_group: number;
  repo: string;
  is_private: number;
  default_branch: string;
  merge_methods: string;
  who: string;
  ai: number;
  lang: string;
  linked_by: string | null;
};
type JobRow = { id: number; chat_id: string; user_id: string; kind: string; state: string; repo: string; data: string; message_id: number | null; rev: number; created_at: number };
type RefRow = { id: number; chat_id: string; repo: string; number: number; is_pull: number };

const toChat = (r: ChatRow): Chat => ({
  chatId: r.chat_id,
  isGroup: !!r.is_group,
  repo: r.repo,
  isPrivate: !!r.is_private,
  defaultBranch: r.default_branch,
  mergeMethods: JSON.parse(r.merge_methods) as MergeMethod[],
  who: r.who as Who,
  ai: !!r.ai,
  lang: r.lang as Lang,
  linkedBy: r.linked_by,
});
const toJob = (r: JobRow): Job => ({
  id: r.id,
  chatId: r.chat_id,
  userId: r.user_id,
  kind: r.kind as JobKind,
  state: r.state as JobState,
  repo: r.repo,
  data: JSON.parse(r.data) as JobData,
  messageId: r.message_id,
  rev: r.rev,
  createdAt: r.created_at,
});
const toRef = (r: RefRow): Ref => ({ id: r.id, chatId: r.chat_id, repo: r.repo, number: r.number, isPull: !!r.is_pull });

/** Unfinished texts are dropped after a day. */
export const JOB_TTL_MS = 24 * 3600_000;

/**
 * Which repository each chat uses, and what is waiting to be confirmed. The
 * text of an issue is deleted as soon as it is on GitHub or cancelled.
 */
export class GitHubStore {
  readonly db: Database;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new Database(path, { create: true, strict: true });
    this.db.exec('PRAGMA journal_mode = WAL');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS chats (
        chat_id TEXT PRIMARY KEY, is_group INTEGER NOT NULL, repo TEXT NOT NULL, is_private INTEGER NOT NULL,
        default_branch TEXT NOT NULL, merge_methods TEXT NOT NULL, who TEXT NOT NULL DEFAULT 'everyone',
        ai INTEGER NOT NULL DEFAULT 1, lang TEXT NOT NULL, linked_by TEXT
      );
      CREATE TABLE IF NOT EXISTS jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id TEXT NOT NULL, user_id TEXT NOT NULL, kind TEXT NOT NULL,
        state TEXT NOT NULL, repo TEXT NOT NULL, data TEXT NOT NULL, message_id INTEGER, rev INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS refs (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id TEXT NOT NULL, repo TEXT NOT NULL, number INTEGER NOT NULL,
        is_pull INTEGER NOT NULL, UNIQUE (chat_id, repo, number)
      );
      CREATE TABLE IF NOT EXISTS ai_use (user_id TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (user_id, day));
    `);
  }

  // ── Chats ──

  chat(chatId: string): Chat | null {
    const r = this.db.query<ChatRow, [string]>('SELECT * FROM chats WHERE chat_id = ?').get(chatId);
    return r ? toChat(r) : null;
  }

  saveChat(c: Chat): void {
    this.db
      .query('INSERT OR REPLACE INTO chats (chat_id, is_group, repo, is_private, default_branch, merge_methods, who, ai, lang, linked_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(c.chatId, c.isGroup ? 1 : 0, c.repo, c.isPrivate ? 1 : 0, c.defaultBranch, JSON.stringify(c.mergeMethods), c.who, c.ai ? 1 : 0, c.lang, c.linkedBy);
  }

  removeChat(chatId: string): void {
    for (const table of ['chats', 'jobs', 'refs']) this.db.query(`DELETE FROM ${table} WHERE chat_id = ?`).run(chatId);
  }

  // ── Jobs ──

  addJob(j: { chatId: string; userId: string; kind: JobKind; state: JobState; repo: string; data: JobData; createdAt: number }): Job {
    const r = this.db
      .query<JobRow, [string, string, string, string, string, string, number]>('INSERT INTO jobs (chat_id, user_id, kind, state, repo, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *')
      .get(j.chatId, j.userId, j.kind, j.state, j.repo, JSON.stringify(j.data), j.createdAt)!;
    return toJob(r);
  }

  job(id: number): Job | null {
    const r = this.db.query<JobRow, [number]>('SELECT * FROM jobs WHERE id = ?').get(id);
    return r ? toJob(r) : null;
  }

  /** Moves a job on, only from the state it is expected in. False when someone got there first. */
  move(id: number, from: JobState, to: JobState): boolean {
    return this.db.query('UPDATE jobs SET state = ?, rev = rev + 1 WHERE id = ? AND state = ?').run(to, id, from).changes === 1;
  }

  setData(id: number, data: JobData): void {
    this.db.query('UPDATE jobs SET data = ?, rev = rev + 1 WHERE id = ?').run(JSON.stringify(data), id);
  }

  setMessage(id: number, messageId: number): void {
    this.db.query('UPDATE jobs SET message_id = ? WHERE id = ?').run(messageId, id);
  }

  /** Over: keeps which issue it became, forgets what it said. */
  finish(id: number, state: 'done' | 'cancelled' | 'unsure', number?: number): void {
    const kept: JobData = number ? { number } : {};
    this.db.query('UPDATE jobs SET state = ?, data = ?, rev = rev + 1 WHERE id = ?').run(state, JSON.stringify(kept), id);
  }

  /** Jobs a restart cut short. */
  interrupted(): Job[] {
    return this.db.query<JobRow, []>("SELECT * FROM jobs WHERE state IN ('writing', 'sending')").all().map(toJob);
  }

  dropOld(now: number): void {
    this.db.query('DELETE FROM jobs WHERE created_at < ?').run(now - JOB_TTL_MS);
    this.db.query('DELETE FROM ai_use WHERE day < ?').run(new Date(now - 2 * 86_400_000).toISOString().slice(0, 10));
  }

  // ── Issues and pull requests shown in a chat ──

  ref(chatId: string, repo: string, number: number, isPull: boolean): Ref {
    this.db.query('INSERT INTO refs (chat_id, repo, number, is_pull) VALUES (?, ?, ?, ?) ON CONFLICT (chat_id, repo, number) DO UPDATE SET is_pull = excluded.is_pull').run(chatId, repo, number, isPull ? 1 : 0);
    return toRef(this.db.query<RefRow, [string, string, number]>('SELECT * FROM refs WHERE chat_id = ? AND repo = ? AND number = ?').get(chatId, repo, number)!);
  }

  refById(chatId: string, id: number): Ref | null {
    const r = this.db.query<RefRow, [number, string]>('SELECT * FROM refs WHERE id = ? AND chat_id = ?').get(id, chatId);
    return r ? toRef(r) : null;
  }

  // ── The AI's daily share ──

  /** Takes one of the person's requests for the day; false when there are none left. */
  takeAi(userId: string, now: number, perDay: number): boolean {
    const day = new Date(now).toISOString().slice(0, 10);
    return (
      this.db
        .query('INSERT INTO ai_use (user_id, day, n) SELECT ?1, ?2, 1 WHERE ?3 > 0 ON CONFLICT (user_id, day) DO UPDATE SET n = n + 1 WHERE n < ?3')
        .run(userId, day, perDay).changes === 1
    );
  }

  /** Everything about one person. A group keeps its repository, without who linked it. */
  forget(userId: string): void {
    this.db.query('DELETE FROM jobs WHERE user_id = ?').run(userId);
    this.db.query('DELETE FROM ai_use WHERE user_id = ?').run(userId);
    this.db.query('DELETE FROM chats WHERE linked_by = ? AND is_group = 0').run(userId);
    this.db.query('UPDATE chats SET linked_by = NULL WHERE linked_by = ?').run(userId);
  }
}
