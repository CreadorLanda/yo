/** Never asked for: a browser draws an SVG by itself, and well. See `paint-svg.ts`. */
export function paintSvg(_svg: string, _w: number, _h: number): Uint8Array {
  throw new Error('a browser paints no drawings');
}
