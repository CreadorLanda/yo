/**
 * Whether a volume change is the person pressing volume up (#535).
 *
 * The system volume runs 0..1. A tiny rise can be rounding noise from the
 * native side, so it has to be a real step.
 */
export function volumeRaised(previous: number, next: number): boolean {
  return next - previous > 0.001;
}
