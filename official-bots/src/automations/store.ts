import { Database } from 'bun:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import type { Lang } from '../lib/time';

export const EVENTS = ['member.joined', 'member.left', 'mention', 'button.clicked'] as const;
export type EventType = (typeof EVENTS)[number] | 'ping';

export type Hook = {
  id: string;
  chatId: string;
  kind: 'in' | 'out';
  name: string;
  /** Incoming: a data URI. */
  avatar: string | null;
  /** Outgoing: where events go, the key that signs them, and which ones. */
  url: string;
  secret: string;
  events: EventType[];
  createdBy: string;
  createdAt: number;
};

export type LogEntry = { at: number; status: number | null; ok: boolean; note: string };
export type Delivery = { id: number; hookId: string; type: string; body: string; attempts: number; createdAt: number };
export type Member = { userId: string; username: string; name: string };

type HookRow = { id: string; chat_id: string; kind: 'in' | 'out'; name: string; avatar: string | null; url: string; secret: string; events: string; created_by: string; created_at: number };

const LOG_DAYS = 30;
const LOG_PER_HOOK = 100;
export const MAX_PENDING_PER_HOOK = 200;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');
/** Letters and digits only, so an id fits in a button's id. */
const newId = () => randomBytes(8).toString('hex');
export const newToken = () => randomBytes(32).toString('base64url');
export const newSecret = () => `whsec_${randomBytes(32).toString('base64url')}`;

/**
 * The Automations bot's state. What a service posts is never written here:
 * the log holds when, the result and why it failed. An outgoing event is
 * kept only until it is delivered or given up on.
 */
export class AutomationsStore {
  readonly db: Database;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new Database(path, { create: true, strict: true });
    this.db.exec('PRAGMA journal_mode = WAL');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS chats (chat_id TEXT PRIMARY KEY, lang TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS hooks (
        id TEXT PRIMARY KEY,
        chat_id TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('in', 'out')),
        name TEXT NOT NULL,
        token_hash TEXT NOT NULL DEFAULT '',
        avatar TEXT,
        url TEXT NOT NULL DEFAULT '',
        secret TEXT NOT NULL DEFAULT '',
        events TEXT NOT NULL DEFAULT '[]',
        created_by TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS hooks_by_chat ON hooks (chat_id);
      CREATE TABLE IF NOT EXISTS log (hook_id TEXT NOT NULL, at INTEGER NOT NULL, status INTEGER, ok INTEGER NOT NULL, note TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS log_by_hook ON log (hook_id, at);
      CREATE TABLE IF NOT EXISTS queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        hook_id TEXT NOT NULL,
        type TEXT NOT NULL,
        body TEXT NOT NULL,
        user_id TEXT NOT NULL DEFAULT '',
        attempts INTEGER NOT NULL DEFAULT 0,
        next_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS queue_due ON queue (next_at);
      CREATE TABLE IF NOT EXISTS members (chat_id TEXT NOT NULL, user_id TEXT NOT NULL, username TEXT NOT NULL, name TEXT NOT NULL, PRIMARY KEY (chat_id, user_id));
    `);
  }

  // ── Chats ──

  lang(chatId: string): Lang | null {
    return this.db.query<{ lang: Lang }, [string]>('SELECT lang FROM chats WHERE chat_id = ?').get(chatId)?.lang ?? null;
  }

  setLang(chatId: string, lang: Lang): void {
    this.db.query('INSERT INTO chats (chat_id, lang) VALUES (?, ?) ON CONFLICT (chat_id) DO UPDATE SET lang = excluded.lang').run(chatId, lang);
  }

  removeChat(chatId: string): void {
    this.db.transaction(() => {
      for (const h of this.hooks(chatId)) this.removeHook(h.id);
      this.db.query('DELETE FROM chats WHERE chat_id = ?').run(chatId);
      this.db.query('DELETE FROM members WHERE chat_id = ?').run(chatId);
    })();
  }

  // ── Webhooks ──

  private hook(r: HookRow): Hook {
    return {
      id: r.id, chatId: r.chat_id, kind: r.kind, name: r.name, avatar: r.avatar, url: r.url, secret: r.secret,
      events: JSON.parse(r.events) as EventType[], createdBy: r.created_by, createdAt: r.created_at,
    };
  }

  addIncoming(h: { chatId: string; name: string; avatar: string | null; by: string; now: number }): { hook: Hook; token: string } {
    const id = newId();
    const token = newToken();
    this.db
      .query('INSERT INTO hooks (id, chat_id, kind, name, token_hash, avatar, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, h.chatId, 'in', h.name, hash(token), h.avatar, h.by, h.now);
    return { hook: this.get(id)!, token };
  }

  addOutgoing(h: { chatId: string; name: string; url: string; events: EventType[]; by: string; now: number }): Hook {
    const id = newId();
    this.db
      .query('INSERT INTO hooks (id, chat_id, kind, name, url, secret, events, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, h.chatId, 'out', h.name, h.url, newSecret(), JSON.stringify(h.events), h.by, h.now);
    return this.get(id)!;
  }

  get(id: string): Hook | null {
    const r = this.db.query<HookRow, [string]>('SELECT * FROM hooks WHERE id = ?').get(id);
    return r ? this.hook(r) : null;
  }

  /** The incoming webhook a secret address belongs to. Only the token's hash is stored and compared. */
  byToken(id: string, token: string): Hook | null {
    const r = this.db.query<HookRow, [string, string]>("SELECT * FROM hooks WHERE id = ? AND kind = 'in' AND token_hash = ?").get(id, hash(token));
    return r ? this.hook(r) : null;
  }

  hooks(chatId: string): Hook[] {
    return this.db.query<HookRow, [string]>('SELECT * FROM hooks WHERE chat_id = ? ORDER BY created_at, id').all(chatId).map((r) => this.hook(r));
  }

  /** A new address or a new signing secret; the old one stops working at once. */
  regenerate(h: Hook): string {
    if (h.kind === 'in') {
      const token = newToken();
      this.db.query('UPDATE hooks SET token_hash = ? WHERE id = ?').run(hash(token), h.id);
      return token;
    }
    const secret = newSecret();
    this.db.query('UPDATE hooks SET secret = ? WHERE id = ?').run(secret, h.id);
    return secret;
  }

  removeHook(id: string): void {
    this.db.transaction(() => {
      this.db.query('DELETE FROM queue WHERE hook_id = ?').run(id);
      this.db.query('DELETE FROM log WHERE hook_id = ?').run(id);
      this.db.query('DELETE FROM hooks WHERE id = ?').run(id);
    })();
  }

  // ── Log ──

  log(hookId: string, e: LogEntry): void {
    this.db.query('INSERT INTO log (hook_id, at, status, ok, note) VALUES (?, ?, ?, ?, ?)').run(hookId, e.at, e.status, e.ok ? 1 : 0, e.note.slice(0, 200));
    this.db.query('DELETE FROM log WHERE hook_id = ?1 AND rowid NOT IN (SELECT rowid FROM log WHERE hook_id = ?1 ORDER BY rowid DESC LIMIT ?2)').run(hookId, LOG_PER_HOOK);
  }

  logs(hookId: string, limit: number): LogEntry[] {
    return this.db
      .query<{ at: number; status: number | null; ok: number; note: string }, [string, number]>('SELECT at, status, ok, note FROM log WHERE hook_id = ? ORDER BY rowid DESC LIMIT ?')
      .all(hookId, limit)
      .map((r) => ({ ...r, ok: !!r.ok }));
  }

  purge(now: number): void {
    this.db.query('DELETE FROM log WHERE at < ?').run(now - LOG_DAYS * 86_400_000);
  }

  // ── Outgoing queue ──

  /** False when the webhook already has too much waiting. */
  enqueue(hookId: string, type: EventType, body: (id: number) => string, userId: string, now: number): boolean {
    return this.db.transaction(() => {
      const n = this.db.query<{ n: number }, [string]>('SELECT count(*) AS n FROM queue WHERE hook_id = ?').get(hookId)!.n;
      if (n >= MAX_PENDING_PER_HOOK) return false;
      const id = Number(this.db.query("INSERT INTO queue (hook_id, type, body, user_id, next_at, created_at) VALUES (?, ?, '', ?, ?, ?)").run(hookId, type, userId, now, now).lastInsertRowid);
      this.db.query('UPDATE queue SET body = ? WHERE id = ?').run(body(id), id);
      return true;
    })();
  }

  /** Takes what is due. The lease keeps a crash in the middle from losing it. */
  claim(now: number, limit: number, leaseMs: number): Delivery[] {
    return this.db.transaction(() => {
      const rows = this.db
        .query<{ id: number; hook_id: string; type: string; body: string; attempts: number; created_at: number }, [number, number]>('SELECT id, hook_id, type, body, attempts, created_at FROM queue WHERE next_at <= ? ORDER BY next_at, id LIMIT ?')
        .all(now, limit);
      for (const r of rows) this.db.query('UPDATE queue SET attempts = attempts + 1, next_at = ? WHERE id = ?').run(now + leaseMs, r.id);
      return rows.map((r) => ({ id: r.id, hookId: r.hook_id, type: r.type, body: r.body, attempts: r.attempts + 1, createdAt: r.created_at }));
    })();
  }

  retryAt(id: number, at: number): void {
    this.db.query('UPDATE queue SET next_at = ? WHERE id = ?').run(at, id);
  }

  done(id: number): void {
    this.db.query('DELETE FROM queue WHERE id = ?').run(id);
  }

  // ── Members, to tell who joined and who left ──

  members(chatId: string): Map<string, Member> {
    return new Map(
      this.db
        .query<{ user_id: string; username: string; name: string }, [string]>('SELECT user_id, username, name FROM members WHERE chat_id = ?')
        .all(chatId)
        .map((r) => [r.user_id, { userId: r.user_id, username: r.username, name: r.name }]),
    );
  }

  setMembers(chatId: string, list: Member[]): void {
    this.db.transaction(() => {
      this.db.query('DELETE FROM members WHERE chat_id = ?').run(chatId);
      for (const m of list) this.db.query('INSERT INTO members (chat_id, user_id, username, name) VALUES (?, ?, ?, ?)').run(chatId, m.userId, m.username, m.name);
    })();
  }

  /** Someone asked to be forgotten. Their webhooks belong to the group and stay, without their name. */
  forget(userId: string): void {
    this.db.transaction(() => {
      this.db.query('DELETE FROM queue WHERE user_id = ?').run(userId);
      this.db.query("UPDATE hooks SET created_by = '' WHERE created_by = ?").run(userId);
      this.db.query("UPDATE members SET username = '', name = '' WHERE user_id = ?").run(userId);
    })();
  }
}
