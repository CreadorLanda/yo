/** What a call looks like in a small window over other apps. */
export type Shape = { width: number; height: number };

const TALL: Shape = { width: 9, height: 16 };
const WIDE: Shape = { width: 16, height: 9 };

/** Standing or lying, as the picture is. */
export const shapeOf = (picture: Partial<Shape> | undefined): Shape =>
  picture?.width && picture.height && picture.width > picture.height ? WIDE : TALL;

type Seen = { isLocal: boolean; isSpeaking: boolean };

/**
 * Whose picture is in it: one of the others, and of several whoever speaks. My own
 * is not worth a window, and a call with no picture has the system's own signs.
 */
export function windowOf<T extends { participant: Seen }>(pictures: readonly T[]): T | undefined {
  const others = pictures.filter((p) => !p.participant.isLocal);
  return others.find((p) => p.participant.isSpeaking) ?? others[0];
}

/** The same on an iPhone, where the system takes the picture out of the view that shows it. */
export const iosWindow = (picture: { publication?: { dimensions?: Shape } }) => ({
  enabled: true,
  startAutomatically: true,
  stopAutomatically: true,
  preferredSize: shapeOf(picture.publication?.dimensions),
});
