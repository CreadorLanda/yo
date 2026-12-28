/** Whether an answer of the server says that this person's live is over, and how: it ended, or they were put out. */
export function whatIsOver(err: unknown): 'ended' | 'banned' | null {
  const { status, code, message } = (err ?? {}) as { status?: unknown; code?: unknown; message?: unknown };
  if (typeof status !== 'number') return null;
  const said = `${code} ${message}`;
  return /no_live/.test(said) ? 'ended' : /banned/.test(said) ? 'banned' : null;
}

/**
 * Being counted in a live, once. A server from before #814 says that there is no
 * live also to somebody whose place it took while the app was behind another one:
 * coming in again is what tells the two apart. `here`: whether they are still in it.
 */
export async function beatOnce(does: { beat: () => Promise<unknown>; join: () => Promise<unknown> }, here: () => boolean): Promise<'ended' | 'banned' | null> {
  try {
    await does.beat();
    return null;
  } catch (err) {
    const over = whatIsOver(err);
    if (over !== 'ended' || !here()) return over;
  }
  return does.join().then(() => null, whatIsOver);
}
