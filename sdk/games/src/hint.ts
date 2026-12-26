export const now = (): number => performance.now();
export const json = JSON.stringify;

const said = new Set<string>();

/** A word to whoever makes the game, once. A game is never stopped for something that the app cannot do. */
export function hint(text: string): void {
  if (!said.has(text)) console.warn(`[zwo] ${text}`);
  said.add(text);
}

type Manifest = { icon?: string; permissions?: string[]; leaderboards?: { id: string; order?: string }[]; players?: { max?: number } };
/** The `zwo-game.json` beside the page. Null when there is none, as when a game has only begun to be made. */
export async function manifest(): Promise<Manifest | null> {
  // A file opened straight from a disk may not read the one beside it, and the browser would complain in red.
  if (location.protocol === 'file:') return null;
  return fetch('zwo-game.json')
    .then((r) => r.json() as Promise<Manifest>)
    .catch(() => null);
}

/** Says why something is not there: most of the time, one word is missing in `zwo-game.json`. */
export async function missing(what: string, permission: string, here: boolean): Promise<void> {
  const listed = (await manifest())?.permissions;
  if (listed && !listed.includes(permission))
    hint(`You called ${what} but zwo-game.json does not list the permission "${permission}".`);
  else if (!here) hint(`${what} is not in this app yet. Ask zwo.can first.`);
}

/** A value as JSON, if it can go or be kept. If not, a word in the console. */
export function carried(value: unknown, most: number, where: string): string | undefined {
  let why = 'something that JSON cannot say';
  try {
    const text = json(value ?? null, (_, v: unknown) => {
      if (typeof v === 'number' && !isFinite(v)) hint(`${where} was given NaN or Infinity.`);
      return v;
    });
    if (text.length <= most) return text;
    why = `${text.length} characters, and ${most} is the most`;
  } catch {
    // Something that goes round in circles, or a function.
  }
  hint(`${where} did nothing: it was given ${why}.`);
}
