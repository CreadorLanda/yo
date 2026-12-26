/**
 * The phones that a game is tried on, in the points a page sees and not in the
 * dots of the screen. `safe` is what the phone keeps for itself on each side:
 * top, right, bottom, left.
 */
export type DeviceId = 'small' | 'common' | 'iphone' | 'tablet';
type Sides = readonly [top: number, right: number, bottom: number, left: number];
export type Device = {
  w: number;
  h: number;
  /** Dots for each point. */
  dots: number;
  corner: number;
  safe: Sides;
  /** Standing on its side. */
  safeTurned: Sides;
  /** What of the camera is on the screen: middle, top, width and height. */
  camera: { y: number; w: number; h: number } | null;
};

export const DEVICES: Record<DeviceId, Device> = {
  // What many people have: a small screen, a bar for the hour, and nothing cut out of it.
  small: { w: 360, h: 640, dots: 2, corner: 20, safe: [24, 0, 0, 0], safeTurned: [24, 0, 0, 0], camera: null },
  common: { w: 412, h: 915, dots: 2.625, corner: 38, safe: [36, 0, 24, 0], safeTurned: [24, 0, 24, 36], camera: { y: 12, w: 12, h: 12 } },
  iphone: { w: 393, h: 852, dots: 3, corner: 54, safe: [59, 0, 34, 0], safeTurned: [0, 59, 21, 59], camera: { y: 11, w: 125, h: 37 } },
  tablet: { w: 820, h: 1180, dots: 2, corner: 26, safe: [24, 0, 20, 0], safeTurned: [24, 0, 20, 0], camera: null },
};
export const DEVICE_IDS = Object.keys(DEVICES) as DeviceId[];

/** The app's own strip, under the phone's (mobile/components/web-games/stage.tsx). */
export const STRIP = 48;

export type Screen = {
  w: number;
  h: number;
  dots: number;
  corner: number;
  safe: Sides;
  strip: number;
  insets: [number, number, number, number];
  camera: { x: number; y: number; w: number; h: number } | null;
};

/** A phone as it is held. The insets are those the app tells a game: its strip is the app's, so it counts as taken. */
export function screenOf(id: DeviceId, turned: boolean): Screen {
  const d = DEVICES[id];
  const [w, h] = turned ? [d.h, d.w] : [d.w, d.h];
  const safe = turned ? d.safeTurned : d.safe;
  const strip = safe[0] + STRIP;
  const c = d.camera;
  return {
    w,
    h,
    dots: d.dots,
    corner: d.corner,
    safe,
    strip,
    insets: [strip, safe[1], safe[2], safe[3]],
    camera: c && (turned ? { x: c.y, y: (h - c.w) / 2, w: c.h, h: c.w } : { x: (w - c.w) / 2, y: c.y, w: c.w, h: c.h }),
  };
}
