/** Every creation is shown on a picture of one shape, so that a page of them lies still and never jumps. How tall it is for its width. */
export const SCENE = 4 / 3;

/** Over the words of a page of its own: as tall as shows what is in it, with room left for the words under it. */
export const overWords = (w: number, { width, height }: { width: number; height: number }): number => Math.round(Math.min(w * 0.78, height * (width >= 700 ? 0.52 : 0.36)));
