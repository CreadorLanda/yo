import type { MessageDTO } from '@/data/api/messages';
import { isMachineText, type PreviewIcon, previewShape } from '@/data/message-preview';
import { isSealedBody } from '@/data/message-sync';

/**
 * Peeking at a conversation from the list (#500): its last few messages,
 * without opening it.
 *
 * A peek reads and nothing else. It never marks the chat read, sends no
 * receipt and starts no disappearing timer, because all of those hang off an
 * explicit "read" call this feature never makes. What it shows follows the
 * list's own rules: a locked chat has no peek, a message is decrypted here and
 * nowhere else, and a view-once message never shows its content.
 *
 * Pure: callers decrypt and translate.
 */
export const PEEK_COUNT = 3;

/** The same gate as the list row: a locked chat shows nothing until revealed. */
export function canPeek(s: { locked: boolean; revealed: boolean }): boolean {
  return !s.locked || s.revealed;
}

/** The newest `count` messages that are still there, oldest first. */
export function selectPeek(messages: MessageDTO[], count = PEEK_COUNT): MessageDTO[] {
  return messages
    .filter((m) => !m.deleted_at && m.message_type !== 'system')
    .sort((a, b) => a.id - b.id)
    .slice(-count);
}

export type PeekContent =
  | { kind: 'text'; text: string }
  /** An icon and an i18n key, plus a caption that replaces the key when there is one. */
  | { kind: 'label'; icon: PreviewIcon; key: string; caption?: string }
  /** Nothing safe to show; the caller says "message". */
  | { kind: 'generic' };

function captionOf(content?: string): string {
  if (!content || !content.trim().startsWith('{')) return '';
  try {
    return ((JSON.parse(content) as { caption?: string }).caption ?? '').trim();
  } catch {
    return '';
  }
}

/**
 * What to show for one message. `plain` is its text once decrypted (null when
 * it could not be); `textOf` strips a link card down to its words.
 */
export function peekContent(
  m: Pick<MessageDTO, 'message_type' | 'view_limit'>,
  plain: string | null,
  textOf: (body: string) => string = (b) => b,
): PeekContent {
  const shape = previewShape(m.message_type);
  // A view-once message is announced, never shown, in a peek as anywhere else.
  if (m.view_limit && m.view_limit > 0) {
    return shape.kind === 'text' ? { kind: 'generic' } : { kind: 'label', icon: shape.icon, key: shape.key };
  }
  if (shape.kind === 'label') return { kind: 'label', icon: shape.icon, key: shape.key };
  if (plain == null || isSealedBody(plain)) return { kind: 'generic' };
  if (shape.kind === 'captioned') {
    return { kind: 'label', icon: shape.icon, key: shape.key, caption: captionOf(plain) || undefined };
  }
  const text = textOf(plain);
  if (isMachineText(text) || !text.trim()) return { kind: 'generic' };
  return { kind: 'text', text };
}
