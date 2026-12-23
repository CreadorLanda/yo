/**
 * What deleting does to the thread on screen, kept apart from the screen so it
 * can be tested. Two different things share the word:
 *
 * - for me: the message goes from my copy of the chat, on all my devices, and
 *   stays for everybody else (the server's message_hides);
 * - for everyone: the message is emptied and leaves a line saying so.
 */

/** The thread without these messages. The same array when none was in it. */
export function withoutMessages<T extends { id: string }>(list: T[], ids: Iterable<string>): T[] {
  const gone = new Set(ids);
  return list.some((m) => gone.has(m.id)) ? list.filter((m) => !gone.has(m.id)) : list;
}

/**
 * Put messages back where they were after the server refused to delete them.
 * `before` is the thread as it was; `now` may have gained messages since, so
 * each one returns after the closest earlier message that is still there.
 */
export function putBack<T extends { id: string }>(now: T[], before: T[], ids: Iterable<string>): T[] {
  const wanted = new Set(ids);
  const out = [...now];
  before.forEach((m, i) => {
    if (!wanted.has(m.id) || out.some((x) => x.id === m.id)) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j -= 1) {
      const k = out.findIndex((x) => x.id === before[j].id);
      if (k >= 0) {
        at = k + 1;
        break;
      }
    }
    out.splice(at, 0, m);
  });
  return out;
}
