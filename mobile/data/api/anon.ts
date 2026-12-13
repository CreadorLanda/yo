import { api } from './client';
import { uploadMedia, type MediaKind } from './media';

/**
 * Anonymous conversations (#211, #513, #514). Server-held, not end-to-end
 * encrypted: the server knows who an alias is and never tells anyone.
 */

export type AnonKind = 'dm' | 'group';
export type AnonStatus = 'invited' | 'active' | 'left' | 'removed' | 'banned';

export interface AnonParticipant {
  id: string;
  /** Set while anonymous: shown as Anónimo#N. */
  alias_no?: number;
  anonymous: boolean;
  revealed: boolean;
  role: 'admin' | 'member';
  status: AnonStatus;
  is_me: boolean;
  /** Only for someone known: joined by name or revealed. */
  user_id?: string;
  username?: string;
  display_name?: string;
  avatar_uri?: string;
}

export interface AnonConversation {
  id: string;
  kind: AnonKind;
  title?: string;
  ttl_seconds: number;
  e2ee: boolean;
  /** Admins only. */
  invite_token?: string;
  /** The normal chat a DM became once both revealed. */
  chat_id?: string;
  me: AnonParticipant;
  participants?: AnonParticipant[];
  unread: number;
  preview?: string;
  last_message_at: string;
  created_at: string;
}

export interface AnonMedia {
  kind: MediaKind;
  mime_type: string;
  size_bytes: number;
  width?: number;
  height?: number;
  duration_ms?: number;
  /** /api/anon/messages/{id}/media */
  url: string;
}

export interface AnonMessage {
  id: number;
  conversation_id: string;
  participant_id: string;
  body?: string;
  media?: AnonMedia;
  created_at: string;
  expires_at: string;
}

const base = '/api/anon';
const conv = (id: string) => `${base}/conversations/${id}`;

export const listAnon = () => api.get<AnonConversation[]>(`${base}/conversations`);
export const getAnon = (id: string) => api.get<AnonConversation>(conv(id));

export const createAnonGroup = (title: string, ttlSeconds: number, anonymous: boolean) =>
  api.post<AnonConversation>(`${base}/groups`, { title, ttl_seconds: ttlSeconds, anonymous });

export const startAnonDM = (userId: string, ttlSeconds: number, anonymous: boolean) =>
  api.post<AnonConversation>(`${base}/dms`, { user_id: userId, ttl_seconds: ttlSeconds, anonymous });

export const joinAnon = (token: string, anonymous: boolean) =>
  api.post<AnonConversation>(`${base}/join`, { token, anonymous });

export const updateAnon = (id: string, patch: { title?: string; ttl_seconds?: number }) =>
  api.patch<AnonConversation>(conv(id), patch);

export const rotateAnonInvite = (id: string) => api.post<AnonConversation>(`${conv(id)}/invite-link`);
export const inviteToAnon = (id: string, userIds: string[]) =>
  api.post<void>(`${conv(id)}/invite`, { user_ids: userIds });
export const acceptAnon = (id: string, anonymous: boolean) =>
  api.post<AnonConversation>(`${conv(id)}/accept`, { anonymous });
export const declineAnon = (id: string) => api.post<void>(`${conv(id)}/decline`);
export const leaveAnon = (id: string) => api.post<void>(`${conv(id)}/leave`);
export const revealAnon = (id: string) => api.post<{ chat_id: string | null }>(`${conv(id)}/reveal`);
export const blockAnon = (id: string) => api.post<void>(`${conv(id)}/block`);
export const reportAnon = (
  id: string,
  body: { reason: string; participant_id?: string; message_ids?: number[] },
) => api.post<void>(`${conv(id)}/report`, body);
export const removeAnonParticipant = (id: string, participantId: string, ban: boolean) =>
  api.post<void>(`${conv(id)}/participants/${participantId}/remove`, { ban });

export const listAnonMessages = (id: string, after = 0) =>
  api.get<AnonMessage[]>(`${conv(id)}/messages?after=${after}`);
export const sendAnonMessage = (id: string, body: string, mediaId?: string) =>
  api.post<AnonMessage>(`${conv(id)}/messages`, { body, media_id: mediaId });
export const markAnonRead = (id: string, messageId: number) =>
  api.post<void>(`${conv(id)}/read`, { message_id: messageId });

/**
 * Upload an attachment for an anonymous message. The name is generic on
 * purpose: a file name such as "ana_selfie.jpg" would follow the bytes.
 */
export async function uploadAnonMedia(opts: {
  uri: string;
  kind: 'image' | 'video' | 'audio';
  mimeType: string;
  width?: number;
  height?: number;
  durationMs?: number;
}): Promise<string> {
  const ext = opts.mimeType.split('/')[1]?.split(';')[0] || 'bin';
  const obj = await uploadMedia({
    uri: opts.uri,
    name: `${opts.kind}.${ext}`,
    mimeType: opts.mimeType,
    width: opts.width,
    height: opts.height,
    durationMs: opts.durationMs,
  });
  return obj.id;
}
