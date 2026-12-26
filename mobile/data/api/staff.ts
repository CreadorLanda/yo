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
