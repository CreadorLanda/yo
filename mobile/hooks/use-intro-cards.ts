import { useIsFocused } from '@react-navigation/native';
import { useEffect } from 'react';

import { whenAppEntered } from '@/data/app-entered';
import { useAppLocked } from '@/data/app-lock';
import { useDialog } from '@/data/dialog-store';
import { useIncomingCall } from '@/data/incoming-call';
import { offerIntro } from '@/data/intro-store';

/** Time for the splash to leave, and for a link or a notification to open its own screen. */
const SETTLE_MS = 1200;

/**
 * Meets whoever enters with the cards they are due, once the chat list has
 * been quiet for a moment: never over a lock, a call, a question or another
 * sheet (`busy`), and not when the app was opened to go somewhere else.
 */
export function useIntroCards(busy: boolean): void {
  const focused = useIsFocused();
  const locked = useAppLocked();
  const asked = useDialog();
  const ringing = useIncomingCall();
  const quiet = focused && !busy && !locked && !asked && !ringing;
  useEffect(() => {
    if (!quiet) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const drop = whenAppEntered(() => {
      timer = setTimeout(() => void offerIntro(), SETTLE_MS);
    });
    return () => {
      drop();
      clearTimeout(timer);
    };
  }, [quiet]);
}
