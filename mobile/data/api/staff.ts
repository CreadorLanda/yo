import type { Checklist } from '@/data/creations/review-model';

import { api } from './client';

/** The review, for the team (docs/tech/creators.md, section 4.8). Read by data/creations/review-model.ts. */
const ROOT = '/api/admin';
const part = encodeURIComponent;
const from = (before?: string) => (before ? `&before=${part(before)}` : '');

/** 404 for everybody who is not of the team. */
export const getStaffMe = () => api.get<unknown>(`${ROOT}/me`);

export const listQueue = (state: 'review' | 'sample', before?: string) => api.get<unknown>(`${ROOT}/creations/queue?state=${state}&limit=30${from(before)}`);
export const getForReview = (build: string) => api.get<unknown>(`${ROOT}/creations/versions/${part(build)}`);
export const decide = (build: string, body: { approve: boolean; reason: string; checklist: Checklist }) => api.post<void>(`${ROOT}/creations/versions/${part(build)}/decision`, body);
/** Without a build it is all of it, whatever its version. */
export const switchOff = (id: string, body: { build?: string; reason: string }) => api.post<void>(`${ROOT}/creations/${part(id)}/off`, body);
export const switchOn = (id: string, body: { build?: string }) => api.post<void>(`${ROOT}/creations/${part(id)}/on`, body);
export const setFeatured = (id: string, featured: boolean) => api.post<void>(`${ROOT}/creations/${part(id)}/featured`, { featured });
export const listReports = (state: 'open' | 'closed', before?: string) => api.get<unknown>(`${ROOT}/creations/reports?state=${state}&limit=30${from(before)}`);
export const closeReport = (report: string, body: { outcome: 'nothing' | 'off' | 'strike'; note: string }) => api.post<void>(`${ROOT}/creations/reports/${part(report)}/close`, body);

const LIST = 30;
export const listCreators = (q: string, from = 0) => api.get<unknown>(`${ROOT}/creators?q=${part(q)}&limit=${LIST}&offset=${from}`);
export const strikeCreator = (id: string, reason: string) => api.post<void>(`${ROOT}/creators/${part(id)}/strike`, { reason });
export const closeCreator = (id: string, reason: string) => api.post<void>(`${ROOT}/creators/${part(id)}/close`, { reason });
export const openCreator = (id: string) => api.post<void>(`${ROOT}/creators/${part(id)}/open`);
/** Who may become a creator while that is not for everybody. */
export const listGuests = (from = 0) => api.get<unknown>(`${ROOT}/creators/guests?limit=${LIST}&offset=${from}`);
export const addGuest = (username: string) => api.post<void>(`${ROOT}/creators/guests`, { username });
export const dropGuest = (user: string) => api.del<void>(`${ROOT}/creators/guests/${part(user)}`);

/** What creators say back to the team. */
export const listTeamNotes = (state: 'open' | 'closed', before?: string) => api.get<unknown>(`${ROOT}/creations/answers?state=${state}&limit=${LIST}${from(before)}`);
export const answerNote = (id: string, note: string) => api.post<void>(`${ROOT}/creations/answers/${part(id)}/close`, { note });
