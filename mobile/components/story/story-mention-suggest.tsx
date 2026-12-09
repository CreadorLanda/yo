import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { MentionPopover } from '@/components/mentions/mention-popover';
import { createChat } from '@/data/api/messages';
import { searchUsers, userByUsername } from '@/data/api/users';
import { getCurrentUser } from '@/data/auth-store';
import { useChats } from '@/data/chat-store';
import { activeMention, insertMention, matchMentionables, type Mentionable } from '@/data/mentions';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/**
 * `@` in any story text (#431): who can be mentioned, as the person types.
 *
 * People you already talk to come first, from the chat list, so the common
 * case needs no network. Past two letters the directory is searched too: a
 * story can mention anyone, and the server only tells those who may see it.
 */
export function useStoryMentions(text: string, onChange: (next: string) => void) {
  const { chats } = useChats();
  const me = getCurrentUser()?.id;
  const at = activeMention(text);
  const query = at?.query ?? null;
  const [found, setFound] = useState<Mentionable[]>([]);

  const known = useMemo<Mentionable[]>(
    () =>
      chats
        .filter((c) => c.type === 'direct' && c.peer_user_id && c.peer_username)
        .map((c) => ({
          id: c.peer_user_id!,
          name: c.title ?? c.peer_username ?? '',
          username: (c.peer_username ?? '').replace(/^@/, ''),
          avatarUri: c.avatar_url ?? '',
        })),
    [chats],
  );

  useEffect(() => {
    if (query == null || query.length < 2) {
      setFound([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchUsers(query)
        .then((list) => {
          if (cancelled) return;
          setFound(
            (list ?? []).map((u) => ({
              id: u.id,
              name: u.display_name || u.username,
              username: u.username,
              avatarUri: u.avatar_uri ?? '',
            })),
          );
        })
        .catch(() => {
          if (!cancelled) setFound([]);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const people = useMemo(() => {
    if (query == null) return [];
    const seen = new Set<string>();
    const all = [...known, ...found].filter((p) => {
      if (p.id === me || seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
    return matchMentionables(all, query, 6);
  }, [known, found, query, me]);

  const pick = (p: Mentionable) => {
    if (!at) return;
    onChange(insertMention(text, at, p.username));
  };

  return { people, pick };
}

/** The suggestions under a story text field; nothing while no `@` is being typed. */
export function StoryMentionSuggest({ text, onChange }: { text: string; onChange: (next: string) => void }) {
  const { people, pick } = useStoryMentions(text, onChange);
  return <MentionPopover people={people} onPick={pick} />;
}

/**
 * Open a chat with someone mentioned on a story. A story has no profile
 * page to send them to; the conversation is where you would go next.
 */
export async function openMentionedUser(username: string): Promise<void> {
  try {
    const user = await userByUsername(username.replace(/^@/, ''));
    if (!user?.id || user.id === getCurrentUser()?.id) return;
    const { chat_id } = await createChat(user.id);
    router.push(`/chat/${chat_id}`);
  } catch {
    showToast(t('stories.mention_open_failed'), 'error', 2400);
  }
}
