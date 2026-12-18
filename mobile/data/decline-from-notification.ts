/**
 * Declining a ringing call from its notification, with the app closed.
 *
 * Pure on purpose: the session check and the request are passed in, so the
 * behaviour can be tested without the app's modules. `background-tasks` wires
 * the real ones.
 */
export type DeclineDeps = {
  /** Resolves true when there is a signed-in session. */
  signedIn: () => Promise<unknown>;
  decline: (chatId: string) => Promise<unknown>;
};

export async function declineFromNotification(
  chatId: string | undefined,
  deps: DeclineDeps,
): Promise<void> {
  if (!chatId) return;
  try {
    if (!(await deps.signedIn())) return;
    await deps.decline(chatId);
  } catch (err) {
    // Offline or signed out: the notification is already gone and the call
    // rings out on the caller's side. Nothing more to do from here.
    console.warn('[call] decline from notification failed:', err);
  }
}
