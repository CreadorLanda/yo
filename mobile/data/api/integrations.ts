import { api } from './client';

/** Connected apps (#337): third-party accounts, linked through the server. */
export type ConnectionBotDTO = { id: string; username: string; display_name: string };

export type ConnectionDTO = {
  status: 'active';
  /** Who you are there, e.g. your GitHub login. */
  account: string;
  connected_at?: string;
  last_used_at?: string;
  /** Verified bots you let use it. */
  bots: ConnectionBotDTO[];
};

export type ToolkitDTO = {
  slug: string;
  name: string;
  /** False when the server cannot connect this service yet. */
  available: boolean;
  connection?: ConnectionDTO;
};

export function listConnections() {
  return api.get<{ toolkits: ToolkitDTO[] }>('/api/integrations');
}

export function startConnection(toolkit: string, callbackUrl: string) {
  return api.post<{ url: string }>(`/api/integrations/${toolkit}/link`, { callback_url: callbackUrl });
}

export function confirmConnection(toolkit: string) {
  return api.post<ToolkitDTO>(`/api/integrations/${toolkit}/confirm`);
}

export function disconnect(toolkit: string) {
  return api.del<void>(`/api/integrations/${toolkit}`);
}

/** `bot` is the bot's id or username. */
export function setBotAccess(toolkit: string, bot: string, allowed: boolean) {
  return api.put<ToolkitDTO>(`/api/integrations/${toolkit}/bots/${encodeURIComponent(bot)}`, { allowed });
}
