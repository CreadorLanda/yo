import { mock } from 'bun:test';

/**
 * A phone for the stores of the gallery: its database in memory, somebody
 * signed in, and a server that answers what a test tells it to.
 */
export const db = { creations: new Map<string, string>(), grants: new Map<string, unknown>(), notes: new Map<string, string>(), broken: false };
export const who = { id: 'ana', display_name: 'Ana Maria Neto', username: 'ana' } as { id: string; display_name: string; username: string } | null as { id: string; display_name: string; username: string };
export const signed = { in: true };

export class ApiError extends Error {
  constructor(public status: number, public code = 'x') {
    super(code);
  }
}

type Answer = (path: string, body?: unknown) => unknown;
export const server: { answer: Answer; asked: string[] } = { answer: () => ({}), asked: [] };

const guard = <T>(f: () => T): Promise<T> => (db.broken ? Promise.reject(new Error('no database')) : Promise.resolve(f()));

export function phone(): void {
  mock.module('../../data/db/creations', () => ({
    listCreations: (a: string) => guard(() => [...db.creations].filter(([k]) => k.startsWith(`${a} `)).map(([, v]) => v)),
    saveCreation: (a: string, id: string, json: string) => guard(() => void db.creations.set(`${a} ${id}`, json)),
    dropCreation: (a: string, id: string) =>
      guard(() => {
        db.creations.delete(`${a} ${id}`);
        for (const k of [...db.grants.keys()]) if (k.startsWith(`${a} ${id} `)) db.grants.delete(k);
      }),
    listChatGrants: (a: string) => guard(() => [...db.grants].filter(([k]) => k.startsWith(`${a} `)).map(([, v]) => v)),
    saveChatGrant: (a: string, g: { id: string; chatId: string; permission: string }) => guard(() => void db.grants.set(`${a} ${g.id} ${g.chatId} ${g.permission}`, g)),
    dropChatGrant: (a: string, id: string, chat: string, p: string) => guard(() => void db.grants.delete(`${a} ${id} ${chat} ${p}`)),
    listNotes: () => guard(() => Object.fromEntries(db.notes)),
    saveNote: (key: string, value: string | null) => guard(() => void (value === null ? db.notes.delete(key) : db.notes.set(key, value))),
    wipeCreations: (keep: string[]) =>
      guard(() => {
        db.creations.clear();
        db.grants.clear();
        for (const k of [...db.notes.keys()]) if (!keep.includes(k)) db.notes.delete(k);
      }),
  }));
  mock.module('../../data/auth-store', () => ({ getCurrentUser: () => (signed.in ? who : null), useCurrentUser: () => (signed.in ? who : null) }));
  const call = (method: string) => async (path: string, body?: unknown) => {
    server.asked.push(`${method} ${path}`);
    const said = server.answer(`${method} ${path}`, body);
    if (said instanceof Error) throw said;
    return said;
  };
  mock.module('../../data/api/client', () => ({
    ApiError,
    getBaseUrl: () => 'https://api.example',
    api: { get: call('GET'), post: call('POST'), put: call('PUT'), del: call('DELETE'), patch: call('PATCH'), upload: call('UPLOAD') },
  }));
  mock.module('expo-constants', () => ({ default: { expoConfig: { version: '1.4.0' } } }));
}
