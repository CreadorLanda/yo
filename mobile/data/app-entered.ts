/**
 * Work that has to wait for the app to be open at the chat list.
 *
 * Opening the app from closed clears the stack and lands on the chat list. A
 * screen opened before that is dismissed by it: a tapped notification or an
 * answered call ended on the chat list. So whoever wants to open a screen from
 * outside the app hands the work over here, and it runs once the landing is
 * done, or at once when the app is already open.
 */
let entered = false;
let waiting: (() => void)[] = [];

/** Runs `work` when the app is in. The function returned drops it if it has not run. */
export function whenAppEntered(work: () => void): () => void {
  if (entered) {
    work();
    return () => {};
  }
  waiting.push(work);
  return () => {
    waiting = waiting.filter((w) => w !== work);
  };
}

/** The chat list is the bottom of the stack: what waited can go on top. */
export function markAppEntered(): void {
  entered = true;
  const ready = waiting;
  waiting = [];
  for (const work of ready) work();
}

/**
 * Signed out: what waited was for the account that is gone. `keep`: they are the
 * same person, with a sign-up to finish first.
 */
export function markAppLeft({ keep = false } = {}): void {
  entered = false;
  if (!keep) waiting = [];
}
