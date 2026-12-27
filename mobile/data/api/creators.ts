import type { LogLine } from '@/data/creations/log-line';

import { api } from './client';

/**
 * Whoever makes things for Zwo, from the phone (docs/tech/creators.md, sections
 * 4.1 to 4.6). What comes back is read by data/creations/studio-model.ts.
 */
const ROOT = '/api/creators';
const part = encodeURIComponent;
const mine = (id: string) => `${ROOT}/creations/${part(id)}`;

export type Myself = { name: string; about?: string; site?: string };
export const getStanding = () => api.get<unknown>(`${ROOT}/me`);
export const becomeCreator = (me: Myself & { handle: string; terms: number }) => api.post<unknown>(`${ROOT}/me`, me);
export const changeCreator = (me: Partial<Myself> & { avatar_media_id?: string }) => api.patch<unknown>(`${ROOT}/me`, me);

export const askComputer = (code: string) => api.get<unknown>(`${ROOT}/login/${part(code)}`);
export const answerComputer = (code: string, allow: boolean) => api.post<void>(`${ROOT}/login/${part(code)}`, { allow });
export const listComputers = () => api.get<unknown>(`${ROOT}/computers`);
export const signOutComputer = (id: string) => api.del<void>(`${ROOT}/computers/${part(id)}`);

export const listMine = () => api.get<unknown>(`${ROOT}/creations`);
export const getMine = (id: string) => api.get<unknown>(mine(id));
export const withdrawVersion = (build: string) => api.post<void>(`${ROOT}/versions/${part(build)}/withdraw`);
export const publishVersion = (build: string) => api.post<void>(`${ROOT}/versions/${part(build)}/publish`);
export const setListed = (id: string, listed: boolean) => api.post<void>(`${mine(id)}/listed`, { listed });

export const listTesters = (id: string) => api.get<unknown>(`${mine(id)}/testers`);
export const inviteTester = (id: string, username: string) => api.post<void>(`${mine(id)}/testers`, { username });
export const removeTester = (id: string, user: string) => api.del<void>(`${mine(id)}/testers/${part(user)}`);
export const listInvites = (id: string) => api.get<unknown>(`${mine(id)}/invites`);
export const makeInvite = (id: string, of: { uses?: number; days?: number }) => api.post<unknown>(`${mine(id)}/invites`, of);
export const endInvite = (id: string, code: string) => api.del<void>(`${mine(id)}/invites/${part(code)}`);

export const listErrors = (id: string, before?: string) => api.get<unknown>(`${mine(id)}/errors${before ? `?before=${part(before)}` : ''}`);
export const listComments = (id: string, before?: string) => api.get<unknown>(`${mine(id)}/feedback${before ? `?before=${part(before)}` : ''}`);
export const getNumbers = (id: string, days = 30) => api.get<unknown>(`${mine(id)}/stats?days=${days}`);

/** To the team, about one of theirs or about the account: the one route that a closed account still has. */
export const listNotes = () => api.get<unknown>(`${ROOT}/answers`);
export const sendNote = (body: { creation?: string; build?: string; text: string }) => api.post<void>(`${ROOT}/answers`, body);

export const listSessions = () => api.get<unknown>(`${ROOT}/dev`);
export const getSession = (session: string) => api.get<unknown>(`${ROOT}/dev/${part(session)}`);
export const closeSession = (session: string) => api.del<void>(`${ROOT}/dev/${part(session)}`);
export const sendLog = (session: string, lines: readonly LogLine[]) => api.post<void>(`${ROOT}/dev/${part(session)}/log`, { lines });

/** One file of a package that is sent, by what is in it. */
export type FileSent = { path: string; sha256: string; size: number };
export const beginUpload = (body: { channel: 'public' | 'beta'; files: FileSent[]; notes?: string }) => api.post<unknown>(`${ROOT}/uploads`, body);
export const putBlock = (upload: string, sha256: string, offset: number, bytes: Uint8Array) =>
  api.put<unknown>(`${ROOT}/uploads/${part(upload)}/files/${sha256}?offset=${offset}`, undefined, { body: bytes as unknown as BodyInit, headers: { 'content-type': 'application/octet-stream' } });
export const completeUpload = (upload: string) => api.post<unknown>(`${ROOT}/uploads/${part(upload)}/complete`);
