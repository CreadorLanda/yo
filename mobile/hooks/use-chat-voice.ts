import { useEffect } from 'react';

import type { Room } from 'livekit-client';

import { useActiveCall } from '@/data/active-call';
import { useActiveLive } from '@/data/active-live';
import { useInCall } from '@/data/incoming-call';
import { chatRoom, joinMedia, leaveMedia, mediaRoom, setTableMic, usePlayMedia } from '@/data/play-media';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/** Said once: how far the voice is sealed is something to know before talking, and not each time. */
let told = false;

/**
 * Talking while a game is played in the messages of a chat, which has no table to
 * be at. Whoever opens the game hears the others, and is heard once they turn
 * their microphone on. In a call or a live people hear each other already.
 */
export function useChatVoice(chat: string | null) {
  const media = usePlayMedia();
  const busy = !!useActiveLive();
  const calls = useInCall();
  const call = useActiveCall();
  const room = chat && !busy && !calls ? chatRoom(chat) : null;
  useEffect(() => {
    if (!room) return;
    void joinMedia(room);
    return () => void leaveMedia();
  }, [room]);
  const on = !!room && media.status === 'on';
  return {
    /** Where the others who play are, for what they see of each other: this one, or the call of the same chat. */
    room: on ? mediaRoom() : call && call.chatId === chat ? (call.room as Room | null) : null,
    /** Left out where there is no voice: no server for it, a call, or nobody to talk to. */
    mic: on
      ? {
          on: media.micOn,
          toggle: () =>
            void setTableMic(!media.micOn)
              .then(() => {
                if (told || media.micOn) return;
                told = true;
                showToast(t('play.voice_not_e2ee'), 'info');
              })
              .catch(() => showToast(t('play.mic_refused'), 'error')),
        }
      : undefined,
    talks: (user: string) => on && !!media.faces[user]?.speaking,
    /** Their microphone is on. */
    open: (user: string) => on && !!media.faces[user]?.micOn,
  };
}
