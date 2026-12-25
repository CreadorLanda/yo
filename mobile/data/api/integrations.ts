import { api } from './client';

/** Connected apps (#337): third-party accounts, linked through the server. */
export type ConnectionBotDTO = { id: string; username: string; display_name: string };

export type ConnectionDTO = {
  /** "expired": the service ended the access, and it has to be linked again. */
  status: 'active' | 'expired';
  /** Who you are there, e.g. your GitHub login. */
  account: string;
  connected_at?: string;
  last_used_at?: string;
  /** Verified bots you let use it. */
  bots: ConnectionBotDTO[];
};

/** One repository, or one board. */
export type AppTargetDTO = { id: string; name: string };

/** Something the app can tell you, and whether it does. */
export type AppEventDTO = {
  key: string;
  on: boolean;
  /** Set when the event is about one thing you choose. */
  target?: 'repo' | 'board';
  targets?: AppTargetDTO[];
};

export type ToolkitDTO = {
  slug: string;
  name: string;
  /** "calendar", "mail", "code"… Missing on an older server, like events. */
  group?: string;
  /** False when the server cannot connect this service yet. */
  available: boolean;
  events?: AppEventDTO[];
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

/** The repositories, or the boards, an app's events can be about. */
export function listAppTargets(toolkit: string) {
  return api.get<{ targets: AppTargetDTO[] }>(`/api/integrations/${toolkit}/targets`);
}

export function setAppEvent(toolkit: string, event: string, on: boolean, target?: AppTargetDTO) {
  return api.put<ToolkitDTO>(`/api/integrations/${toolkit}/events/${encodeURIComponent(event)}`, { on, target });
}
