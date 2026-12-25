import { PersonColors } from '@/constants/theme';

/** Who holds each phone. The one who opened the table is the first. */
export const NAMES = ['Yara', 'Kiluanji', 'Nzinga', 'Ndalu', 'Weza', 'Zola', 'Luena', 'Mauro'] as const;
export const MOST = NAMES.length;

/** Their colour is the one the app gives a name in a group, so it reads on both grounds. */
export const colourOf = (id: number, dark: boolean): string => PersonColors[dark ? 'dark' : 'light'][(id - 1) % MOST];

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
