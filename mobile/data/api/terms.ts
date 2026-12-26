import { api } from './client';

/** Record on the account which version of the terms was accepted. */
export const acceptTermsVersion = (version: string) => api.post<void>('/api/terms/accept', { version });
