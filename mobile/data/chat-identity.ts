import type { ChatDTO } from '@/data/api/messages';

/** Resolve the human-facing identity for a chat in every list and header. */
export function displayChatName(
  chat: Pick<ChatDTO, 'is_self' | 'title' | 'peer_username'>,
  selfLabel: string,
  fallback: string,
  nickname?: string,
): string {
  if (chat.is_self) return selfLabel;
  if (nickname) return nickname;
  return chat.title ?? chat.peer_username ?? fallback;
}

/** Return only exact @handles present in text; nickname words stay ordinary text. */
export function resolvedMentions(text: string, handles: readonly string[]): string[] {
  const found = new Set<string>();
  const tokens = text.match(/(^|[^\p{L}\p{N}_])@([a-z0-9_]{1,32})(?![a-z0-9_])/giu) ?? [];
  const known = new Set(handles.map((handle) => handle.replace(/^@/, '').toLocaleLowerCase()));
  for (const token of tokens) {
    const handle = /@([a-z0-9_]{1,32})/i.exec(token)?.[1]?.toLocaleLowerCase();
    if (handle && known.has(handle)) found.add(handle);
  }
  return [...found];
}
