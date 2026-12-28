import { useIsFocused } from '@react-navigation/native';
import { useEffect } from 'react';

import { whenAppEntered } from '@/data/app-entered';
import { useAppLocked } from '@/data/app-lock';
import { useDialog } from '@/data/dialog-store';
import { useIncomingCall } from '@/data/incoming-call';
import { offerIntro } from '@/data/intro-store';
import { enterSignup } from '@/data/navigation';
import { askOldChoices } from '@/data/old-choices';
import { nameStillToChoose, signupLeft } from '@/data/signup';
import { getCurrentUser } from '@/data/auth-store';
import { useTermsGate } from '@/hooks/use-terms-gate';

/** Time for the splash to leave, and for a link or a notification to open its own screen. */
const SETTLE_MS = 1200;

let met: string | null = null;
/** Whoever entered was met with all that was due, and there is room for the smaller things (#816). */
export const wasMet = (): boolean => !!met && met === getCurrentUser()?.id;

/** What is due, one thing at a time. The next comes when the chat list is quiet again. */
async function meet(still: () => boolean): Promise<void> {
  if (await nameStillToChoose()) {
    const user = getCurrentUser();
    const step = user && (await signupLeft(user));
    if (step && still()) enterSignup(step);
    return;
  }
  if (!still() || (await askOldChoices(still)) || !still()) return;
  await offerIntro();
  met = getCurrentUser()?.id ?? null;
}

/**
 * Meets whoever enters with the cards they are due, once the chat list has
 * been quiet for a moment: never over the terms, a lock, a call, a question or another
 * sheet (`busy`), and not when the app was opened to go somewhere else.
 */
export function useIntroCards(busy: boolean): void {
  const focused = useIsFocused();
  const locked = useAppLocked();
  const asked = useDialog();
  const ringing = useIncomingCall();
  const terms = useTermsGate();
  const quiet = focused && !busy && !terms && !locked && !asked && !ringing;
  useEffect(() => {
    if (!quiet) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let here = true;
    const drop = whenAppEntered(() => {
      timer = setTimeout(() => void meet(() => here), SETTLE_MS);
    });
    return () => {
      here = false;
      drop();
      clearTimeout(timer);
    };
  }, [quiet]);
}
