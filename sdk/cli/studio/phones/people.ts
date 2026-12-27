import { PersonColors, PlayColors } from '@/constants/theme';

/** Who holds each phone. The one who opened the table is the first. */
export const NAMES = ['Yara', 'Kiluanji', 'Nzinga', 'Ndalu', 'Weza', 'Zola', 'Luena', 'Mauro'] as const;
export const MOST = NAMES.length;
/** The real phone of whoever makes the game, as one more of them. */
export const REAL = MOST + 1;

/** Their colour is the one the app gives a name in a group, so it reads on both grounds. */
export const colourOf = (id: number, dark: boolean): string =>
  id === REAL ? PlayColors.gold : PersonColors[dark ? 'dark' : 'light'][(id - 1) % MOST];

/**
 * A face for each person, as the app sends one to a game: a small picture inside
 * the message, never an address. Here it is the letter of their name.
 */
const faces = new Map<string, string>();
export function faceOf(id: number, size = 96): string {
  const key = `${id}:${size}`;
  const was = faces.get(key);
  if (was) return was;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  g.fillStyle = colourOf(id, false);
  g.fillRect(0, 0, size, size);
  g.fillStyle = '#FFFFFF';
  g.font = `600 ${size * 0.46}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText(NAMES[id - 1][0], size / 2, size * 0.66);
  const face = canvas.toDataURL('image/jpeg', 0.8);
  faces.set(key, face);
  return face;
}

/** Their characters: eight people who can be told from afar, and nobody of them the same as somebody else. */
export const CHARACTERS = [
  '1.s2h9k0f1t8b0o6w0n7.F8B734.323866',
  '1.s0h2k0f0t3b1o7w0n10.D9553F.F1E7D2',
  '1.s1h3k0f7t6b2o1w9n9.67C9B1.483E74',
  '1.s3h12k1f3t2b6o2w7n4.0587AC.F6D56B',
  '1.s2h10k0f5t13b9o6w0n8.7A2B56.F2C681',
  '1.s5h16k4f2t5b0o5w5n11.47944C.F4EEE0',
  '1.s1h13k0f6t1b4o4w0n6.E98095.723459',
  '1.s4h17k2f4t9b2o3w3n5.DC7533.21374E',
] as const;

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
/** The id by which a game knows somebody: the same each time and for everybody in the room, and another one in each game (contract, 5.3). */
export async function playerId(creation: string, user: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`zwo.player\n${creation}\n${user}`)));
  let out = '';
  for (let bit = 0; out.length < 20; bit += 5) {
    const two = (hash[bit >> 3] << 8) | (hash[(bit >> 3) + 1] ?? 0);
    out += BASE32[(two >> (11 - (bit & 7))) & 31];
  }
  return out;
}
