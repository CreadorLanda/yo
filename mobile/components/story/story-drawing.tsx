import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { Dimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';

import {
  addStroke,
  drawingIsFull,
  strokePath,
  type StoryStroke,
} from '@/data/story-drawing';

type Size = { width: number; height: number };

/**
 * The frame the drawing is measured against: the window from its top, the
 * same one the story's words use. Not absoluteFill, because the viewer runs
 * under the navigation bar and the composer stops above it; strokes saved
 * against one would sit lower or higher on the other.
 */
/** Layers stack inside the frame, each at its top left corner. */
const layer = { position: 'absolute', top: 0, left: 0 } as const;

const frame = {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  height: Dimensions.get('window').height,
} as const;

/**
 * The finished lines. The path of each stroke is worked out once per list and
 * size, and the whole layer is skipped while a new line is being drawn: the
 * live line is its own layer, so a drag redraws one path, not all of them.
 */
const Lines = memo(function Lines({
  strokes,
  size,
  live = false,
}: {
  strokes: readonly StoryStroke[];
  size: Size;
  /** The stroke still under the finger: a blur one shows as a guide. */
  live?: boolean;
}) {
  const paths = useMemo(
    () => strokes.map((s) => strokePath(s, size.width, size.height)),
    [strokes, size.width, size.height],
  );
  if (size.width === 0 || size.height === 0) return null;
  return (
    <Svg width={size.width} height={size.height} pointerEvents="none" style={layer}>
      {strokes.map((s, i) =>
        // A blur stroke is drawn by blurring the photo, not as a line (#559).
        // The one being painted shows as a faint guide until the finger lifts.
        s.blur && !live ? null : (
          <Path
            key={i}
            d={paths[i]}
            stroke={s.blur ? 'rgba(255,255,255,0.35)' : s.color}
            strokeWidth={Math.max(1, s.width * size.width)}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ),
      )}
    </Svg>
  );
});

/**
 * The lines of a story's drawing over its picture. Takes no touches, so taps
 * and holds still reach the viewer's zones underneath.
 */
export function StoryDrawing({ strokes }: { strokes: readonly StoryStroke[] }) {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  if (strokes.length === 0) return null;
  return (
    <View
      style={frame}
      pointerEvents="none"
      onLayout={(e) => setSize(e.nativeEvent.layout)}>
      <Lines strokes={strokes} size={size} />
    </View>
  );
}

/**
 * Draw with a finger. The strokes belong to the caller, so undo and the
 * published story read the same list; this only adds one when a finger lifts.
 */
export function DrawingCanvas({
  strokes,
  color,
  width,
  blur = false,
  enabled,
  onChange,
}: {
  strokes: readonly StoryStroke[];
  color: string;
  width: number;
  /** Paint with the blur brush (#559). */
  blur?: boolean;
  /** Off, the lines still show but the canvas lets touches through. */
  enabled: boolean;
  onChange: (next: StoryStroke[]) => void;
}) {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [live, setLive] = useState<StoryStroke | null>(null);
  const points = useRef<[number, number][]>([]);
  const sizeRef = useRef(size);
  sizeRef.current = size;

  const point = useCallback((x: number, y: number): [number, number] => {
    const { width: w, height: h } = sizeRef.current;
    return [w ? x / w : 0, h ? y / h : 0];
  }, []);

  const begin = useCallback(
    (x: number, y: number) => {
      // Nothing more fits: say nothing, draw nothing, rather than a line that vanishes.
      if (drawingIsFull(strokes)) return;
      points.current = [point(x, y)];
      setLive({ color, width, points: points.current, ...(blur ? { blur: true as const } : {}) });
    },
    [blur, color, point, strokes, width],
  );

  const move = useCallback(
    (x: number, y: number) => {
      if (points.current.length === 0) return;
      const next = point(x, y);
      const last = points.current[points.current.length - 1];
      // Under 0.2% of the frame the finger has barely moved: the line would not
      // change, and the point would only be thinned away on lift.
      if (Math.hypot(next[0] - last[0], next[1] - last[1]) < 0.002) return;
      points.current.push(next);
      setLive({ color, width, points: points.current, ...(blur ? { blur: true as const } : {}) });
    },
    [blur, color, point, width],
  );

  const end = useCallback(() => {
    if (points.current.length === 0) return;
    const done: StoryStroke = { color, width, points: points.current, ...(blur ? { blur: true as const } : {}) };
    points.current = [];
    setLive(null);
    onChange(addStroke(strokes, done));
  }, [blur, color, onChange, strokes, width]);

  const pan = Gesture.Pan()
    .enabled(enabled)
    .runOnJS(true)
    .minDistance(0)
    .onBegin((e) => begin(e.x, e.y))
    .onUpdate((e) => move(e.x, e.y))
    .onFinalize(() => end());

  return (
    <GestureDetector gesture={pan}>
      <View
        style={frame}
        pointerEvents={enabled ? 'auto' : 'none'}
        onLayout={(e) => setSize(e.nativeEvent.layout)}>
        <Lines strokes={strokes} size={size} />
        {live ? <Lines strokes={[live]} size={size} live /> : null}
      </View>
    </GestureDetector>
  );
}
