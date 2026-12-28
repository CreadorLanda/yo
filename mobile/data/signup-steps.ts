/**
 * Where a sign-up was left. No React Native and no storage, so that every way
 * of closing the app halfway can be tested.
 *
 * The session exists from the code of the phone on. An app that was closed after
 * it went straight in on the next start, with an account that had no name (#813).
 */
export type SignupStep = 'email' | 'profile' | 'pin' | 'username' | 'permissions';
const STEPS: readonly string[] = ['email', 'profile', 'pin', 'username', 'permissions'] satisfies SignupStep[];

/** The step that was on the screen, and whose it was. */
export type KeptStep = { userId: string; step: SignupStep };
export type HalfwayUser = { id: string; display_name: string; username_pending?: boolean; email_verified?: boolean };

export function readKept(raw: string | null): KeptStep | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<KeptStep> | null;
    return typeof v?.userId === 'string' && STEPS.includes(v.step ?? '') ? (v as KeptStep) : null;
  } catch {
    return null;
  }
}

/**
 * The step to go on from, or null for whoever has finished. What this phone kept
 * says where they were; what the account says holds on any phone, and for the
 * accounts that stopped before there was anything to keep.
 */
export function stepLeft(user: HalfwayUser, kept: KeptStep | null): SignupStep | null {
  const at = kept?.userId === user.id ? kept.step : null;
  if (at === 'email' && !user.email_verified) return 'email';
  if (!user.display_name.trim()) return 'profile';
  // The name was saved, and the app closed before the next screen came.
  if (at === 'profile' || at === 'pin') return 'pin';
  if (user.username_pending) return 'username';
  if (at === 'username' || at === 'permissions') return 'permissions';
  return null;
}
