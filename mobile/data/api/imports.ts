import { api } from './client';

/** Conversations brought from another app, sealed by this phone (#771). */
export type ImportDTO = {
  id: string;
  meta: string;
  parts: number;
  files: number;
  bytes: number;
  complete: boolean;
  created_at: string;
  updated_at: string;
};

export type ImportsDTO = { imports: ImportDTO[]; used_bytes: number; max_bytes: number };

export const listServerImports = () => api.get<ImportsDTO>('/api/imports');

export const putServerImport = (id: string, body: { meta: string; complete: boolean }) =>
  api.put<void>(`/api/imports/${id}`, body);

export const getServerPart = (id: string, seq: number) => api.get<{ data: string }>(`/api/imports/${id}/parts/${seq}`);

export const putServerPart = (id: string, seq: number, data: string) =>
  api.put<void>(`/api/imports/${id}/parts/${seq}`, { data });

export const claimServerFiles = (id: string, mediaIds: string[]) =>
  api.post<void>(`/api/imports/${id}/files`, { media_ids: mediaIds });

export const deleteServerImport = (id: string) => api.del<void>(`/api/imports/${id}`);
