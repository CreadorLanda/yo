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
  target?: 'repo' | 'board' | 'page';
  targets?: AppTargetDTO[];
};

/** Instagram or Facebook: what goes there by itself, and its messages. */
export type SocialDTO = {
  /** Nothing can be done before one of the pages is chosen. */
  needs_page: boolean;
  page?: AppTargetDTO;
  auto_stories: boolean;
  auto_posts: boolean;
  auto_channels: boolean;
  inbox: boolean;
  /** Those conversations are among the chats, and not only in a place of their own. */
  in_chats: boolean;
  /** The app does not let its messages be read. */
  inbox_refused: boolean;
  /** This server can publish there. */
  can_share: boolean;
};

export type SocialPatch = Partial<Pick<SocialDTO, 'page' | 'auto_stories' | 'auto_posts' | 'auto_channels' | 'inbox' | 'in_chats'>>;

export type ShareKind = 'story' | 'post' | 'reel';

/** Something published here, on its way to another app. */
export type ShareDTO = {
  id: string;
  app: string;
  kind: ShareKind;
  status: 'queued' | 'done' | 'failed';
  /** Why it failed: "video_story", "needs_photo"… */
  reason?: string;
  created_at: string;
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
  /** Only there once a social app is connected. */
  social?: SocialDTO;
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

export function setSocial(toolkit: string, patch: SocialPatch) {
  return api.put<ToolkitDTO>(`/api/integrations/${toolkit}/settings`, patch);
}

export function listShares() {
  return api.get<{ shares: ShareDTO[] }>('/api/integrations/shares');
}

/** `id` is ours: asked twice with the same one, it is published once. */
export function createShare(req: {
  id: string;
  apps: string[];
  kind: ShareKind;
  caption?: string;
  media_ids: string[];
  overlay_id?: string;
}) {
  return api.post<{ shares: ShareDTO[] }>('/api/integrations/shares', req);
}
