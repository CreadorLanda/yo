import { PersonColors } from '@/constants/theme';

/**
 * The colour of someone's name in a group: always the same for the same
 * person, on every device, so a thread can be followed by colour.
 */
export function personColor(id: string | undefined, dark: boolean): string {
  const set = dark ? PersonColors.dark : PersonColors.light;
  let h = 0;
  for (const c of id ?? '') h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return set[h % set.length];
}
