/**
 * How much a phone is asked for. What it can draw at the very most is not what it should draw: at the edge it gets hot, slows
 * down with everything else that is on it, and empties its battery. So each kind of phone has a ceiling, well under that edge.
 */
export type Strength = 'weak' | 'middle' | 'strong' | 'whole';

export type Asked = {
  /** Points of the picture for each one of the page, at the most. */
  sharp: number;
  detail: 0 | 1 | 2 | 3;
  /** Pictures a second. Thirty that are even are better than forty that are not. */
  fps: 30 | 60;
  /** Whether each point is painted with the short way of the light. */
  lite: boolean;
};
export const ASKED: Readonly<Record<Strength, Asked>> = {
  weak: { sharp: 1, detail: 0, fps: 30, lite: true },
  middle: { sharp: 1.25, detail: 1, fps: 60, lite: true },
  strong: { sharp: 1.5, detail: 2, fps: 60, lite: false },
  whole: { sharp: 2, detail: 3, fps: 60, lite: false },
};

export type Known = {
  /** What the graphics card says that it is. */
  gpu?: string;
  /** In GB, where it is told. */
  memory?: number;
  touch?: boolean;
  /** The longer side of the screen, in points of a page. */
  tall?: number;
};

function ofCard(gpu: string): Strength {
  const n = (what: RegExp) => Number(what.exec(gpu)?.[1] ?? NaN);
  const adreno = n(/Adreno\D*(\d{3})/i);
  if (adreno) return adreno < 530 || adreno === 610 || adreno === 702 ? 'weak' : adreno < 640 || adreno === 710 ? 'middle' : 'strong';
  if (/Mali-[T4]|PowerVR|Vivante|VideoCore|SwiftShader|llvmpipe/i.test(gpu)) return 'weak';
  const mali = n(/Mali-G(\d+)/i);
  if (mali) return mali <= 52 || mali === 310 ? 'weak' : mali <= 72 ? 'middle' : 'strong';
  return /Immortalis|Xclipse|Apple/i.test(gpu) ? 'strong' : 'middle';
}

export function strengthOf({ gpu = '', memory = 8, touch = false, tall = 900 }: Known): Strength {
  if (!touch) return memory <= 2 ? 'middle' : 'whole';
  const card = ofCard(gpu);
  if (card === 'weak' || memory <= 2) return 'weak';
  // An iPhone does not say which one it is. All those with a button under the screen are this short, up to the 8 Plus.
  if (/Apple/i.test(gpu) && tall <= 736) return 'middle';
  return memory <= 3 ? 'middle' : card;
}

/** What this phone says of itself. */
export function strength(gl: { getExtension(name: string): unknown; getParameter(what: number): unknown; RENDERER: number } | null): Strength {
  const more = gl?.getExtension('WEBGL_debug_renderer_info') as { UNMASKED_RENDERER_WEBGL: number } | null | undefined;
  return strengthOf({
    gpu: String((gl && (more ? gl.getParameter(more.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))) || ''),
    memory: (globalThis.navigator as { deviceMemory?: number } | undefined)?.deviceMemory,
    touch: (globalThis.navigator?.maxTouchPoints ?? 0) > 0 && globalThis.matchMedia?.('(pointer: coarse)').matches === true,
    tall: globalThis.screen ? Math.max(screen.width, screen.height) : undefined,
  });
}

/** The same before there is a picture, for a game that has to know what to load. */
export function strengthHere(): Strength {
  const gl = document.createElement('canvas').getContext('webgl2');
  const is = strength(gl);
  // A phone gives out few of these.
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return is;
}

/** Lets so many pictures a second through, and no more: a screen of 120 would have twice as many drawn for nothing. */
export class Beat {
  private due = 0;
  constructor(public fps: number) {}
  turn(now: number): boolean {
    const step = 1000 / this.fps;
    // A screen is never quite on time.
    if (now < this.due - 4 && now > this.due - 1000) return false;
    this.due = Math.abs(now - this.due) > step ? now + step : this.due + step;
    return true;
  }
}
