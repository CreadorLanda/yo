import { svgReads } from './svg-reads';

/**
 * An SVG as the bytes of a PNG, `w` by `h` pixels. Only ever one the app drew
 * itself: given one it cannot read, Skia takes the whole app down, so one that
 * is not well formed is refused here and is drawn as SVG instead.
 */
export function paintSvg(svg: string, w: number, h: number): Uint8Array {
  if (!svgReads(svg)) throw new Error(`not well formed: ${svg.slice(0, 200)}`);
  // Asked for here and not above: it is a lot to read when the app opens, and
  // by the second time every face on the first screen is a file already.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { ImageFormat, Skia } = require('@shopify/react-native-skia') as typeof import('@shopify/react-native-skia');
  // With no size of its own it takes the one it is given.
  const open = svg.indexOf('>');
  const dom = Skia.SVG.MakeFromString(svg.slice(0, open).replace(/ (width|height)="[^"]*"/g, '') + svg.slice(open));
  const surface = Skia.Surface.Make(w, h);
  if (!dom || !surface) throw new Error(`nothing to paint ${w} by ${h} on`);
  surface.getCanvas().drawSvg(dom, w, h);
  surface.flush();
  const image = surface.makeImageSnapshot();
  const bytes = image.encodeToBytes(ImageFormat.PNG, 100);
  image.dispose();
  surface.dispose();
  dom.dispose();
  return bytes;
}
