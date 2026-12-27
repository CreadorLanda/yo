import type { Device, Fault } from '@/data/creations/run-report';

import { api } from './client';

/**
 * The gallery (docs/tech/creators.md, section 4.5). What comes back is read by
 * data/creations/model.ts, so none of it has a type here: it is in part what
 * people outside the team wrote.
 */
export type ListQuery = { kind?: string; category?: string; q?: string; sort?: 'used' | 'new'; before?: string; limit?: number };

const at = (id: string) => `/api/creations/${encodeURIComponent(id)}`;

const query = (of: Record<string, string | number | undefined>) => {
  const said = Object.entries(of).filter(([, v]) => v !== undefined && v !== '');
  return said.length ? `?${said.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&')}` : '';
};

export const getGalleryHome = () => api.get<unknown>('/api/creations/home');
export const listGallery = (of: ListQuery) => api.get<unknown>(`/api/creations${query(of)}`);
/** `build`: the version that a table began with, for whoever is at it. */
export const getCreation = (id: string, build?: string) => api.get<unknown>(`${at(id)}${query({ build })}`);
export const getCreator = (handle: string) => api.get<unknown>(`/api/creators/by/${encodeURIComponent(handle)}`);

/** Adds one to a number. Nothing is kept of who said yes. */
export const countInstall = (id: string) => api.post<void>(`${at(id)}/installs`);

export const listFavorites = () => api.get<unknown>('/api/creations/favorites');
export const setFavorite = (id: string, on: boolean) => (on ? api.put<void>(`${at(id)}/favorite`) : api.del<void>(`${at(id)}/favorite`));

export const listBlockedCreations = () => api.get<unknown>('/api/creations/blocked');
export const setCreationBlocked = (id: string, on: boolean) => (on ? api.put<void>(`${at(id)}/block`) : api.del<void>(`${at(id)}/block`));
export const setCreatorBlocked = (handle: string, on: boolean) => {
  const block = `/api/creators/by/${encodeURIComponent(handle)}/block`;
  return on ? api.put<void>(block) : api.del<void>(block);
};

export const REPORT_REASONS = ['privacy', 'unsafe', 'sexual', 'hate', 'spam', 'copy', 'broken', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const reportCreation = (id: string, reason: ReportReason, note?: string) => api.post<void>(`${at(id)}/reports`, { reason, ...(note ? { note } : {}) });

/** What broke in something from the gallery, when the person wants its creator to know. It says nothing of who. */
export const tellErrors = (id: string, broke: { build: string; device: Device; errors: readonly Fault[] }) => api.post<void>(`${at(id)}/errors`, broke);

/** Public, and the same for everybody: asking for it tells nobody what is on this phone. */
export const getOffList = () => api.get<unknown>('/api/creations/revoked', { auth: false });
export const getCreationKeys = () => api.get<unknown>('/api/creations/keys', { auth: false });

// Boards and what a game keeps (sections 5.4 and 5.5). They are read by data/web-games/{boards,progress}.ts.
export const postScore = (id: string, result: { board: string; score: number; chat_id?: string }) => api.post<unknown>(`${at(id)}/scores`, result);
export const getScores = (id: string, of: { board: string; scope: string; chat_id?: string }) => api.get<unknown>(`${at(id)}/scores${query(of)}`);
export const getSave = (id: string) => api.get<unknown>(`${at(id)}/save`);
export const putSave = (id: string, save: { data: unknown; turn: number }) => api.put<unknown>(`${at(id)}/save`, save);
