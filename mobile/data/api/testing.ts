import type { RunReport } from '@/data/creations/run-report';

import { api } from './client';

/** What somebody was invited to test (docs/tech/creators.md, section 4.7). Read by data/creations/testing-model.ts. */
const at = (id: string) => `/api/testing/${encodeURIComponent(id)}`;

export const listTesting = () => api.get<unknown>('/api/testing');
export const getTesting = (id: string) => api.get<unknown>(at(id));
export const acceptTesting = (id: string) => api.post<void>(`${at(id)}/accept`);
export const leaveTesting = (id: string) => api.del<void>(at(id));

export const getInvite = (code: string) => api.get<unknown>(`/api/testing/invites/${encodeURIComponent(code)}`);
export const acceptInvite = (code: string) => api.post<void>(`/api/testing/invites/${encodeURIComponent(code)}`);

export const sendFeedback = (id: string, form: FormData) => api.upload<void>(`${at(id)}/feedback`, form);

export const sendRun = (id: string, report: RunReport) => api.post<void>(`${at(id)}/reports`, report);
