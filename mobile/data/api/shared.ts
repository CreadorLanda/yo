import { api } from '@/data/api/client';

/** What a chat shares through its mods: sealed entries, in the order the server took them (docs/tech/creators.md, 7.4). */
export type SharedDTO = { seq: number; sender_id: string; body: string; created_at: string };

export const addShared = (chatId: string, body: string): Promise<{ seq: number; created_at: string }> => api.post(`/api/chats/${chatId}/shared`, { body });
export const listSharedAfter = (chatId: string, after: number): Promise<{ entries: SharedDTO[]; first: number }> => api.get(`/api/chats/${chatId}/shared?after=${after}&limit=200`);
