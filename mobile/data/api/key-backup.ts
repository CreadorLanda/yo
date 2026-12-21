import { api } from './client';

/** The PIN key backup endpoints. Everything binary is base64url. */

export type KeyBackupStatus = {
  exists: boolean;
  has_blob: boolean;
  salt?: string;
  kdf?: string;
  attempts_left: number;
  locked_until?: string;
  updated_at?: string;
};

export const keyBackupStatus = () => api.get<KeyBackupStatus>('/api/keybackup');

export const setupKeyBackup = (req: { salt: string; kdf: string; auth_key: string; write_token: string }) =>
  api.post<{ server_key: string }>('/api/keybackup', req);

export const putKeyBackupBlob = (req: { write_token: string; blob: string }) =>
  api.put<void>('/api/keybackup/blob', req);

export const unlockKeyBackup = (authKey: string) =>
  api.post<{ server_key: string; blob: string }>('/api/keybackup/unlock', { auth_key: authKey });

export const deleteKeyBackup = () => api.del<void>('/api/keybackup');
