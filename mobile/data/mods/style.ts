import type { TextStyle, ViewStyle } from 'react-native';

import { Typography } from '@/constants/theme';
import { paint, type Props } from '@/data/mods/nodes';

/**
 * The style of a mod in the words of React Native. What comes in was read by
 * nodes.ts already: every number is within what fits, every name is on its list.
 * Pure.
 */
export type Paint = (color: unknown) => string | undefined;
export const painter =
  (colors: Readonly<Record<string, string>>, fade: (color: string, by: number) => string): Paint =>
  (color) =>
    paint(color, colors, fade);

const ALIGN = { start: 'flex-start', end: 'flex-end', center: 'center', stretch: 'stretch', baseline: 'baseline' } as const;
const JUSTIFY = { start: 'flex-start', end: 'flex-end', center: 'center', between: 'space-between', around: 'space-around', evenly: 'space-evenly' } as const;
/** These have the same name and the same meaning on both sides. */
const SAME = [
  'flex', 'gap', 'padding', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight',
  'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight', 'aspectRatio', 'position', 'top', 'bottom', 'left', 'right', 'opacity',
] as const;
const OTHER = { paddingX: 'paddingHorizontal', paddingY: 'paddingVertical', marginX: 'marginHorizontal', marginY: 'marginVertical', radius: 'borderRadius', border: 'borderWidth' } as const;

/** The subset shared by View and Text. Both render the same mod layout properties. */
type ModLayout = Pick<ViewStyle,
  (typeof SAME)[number] | (typeof OTHER)[keyof typeof OTHER] |
  'flexDirection' | 'flexWrap' | 'alignItems' | 'alignSelf' | 'justifyContent' |
  'backgroundColor' | 'borderColor' | 'overflow' | 'transform'
>;

export function viewStyle(style: unknown, color: Paint): ModLayout {
  const s = (style ?? {}) as Props;
  const out: Record<string, unknown> = {};
  for (const k of SAME) if (s[k] !== undefined) out[k] = s[k];
  for (const [k, name] of Object.entries(OTHER)) if (s[k] !== undefined) out[name] = s[k];
  if (s.direction) out.flexDirection = s.direction;
  if (s.wrap) out.flexWrap = 'wrap';
  if (s.align) out.alignItems = ALIGN[s.align as 'start'];
  if (s.alignSelf) out.alignSelf = ALIGN[s.alignSelf as 'start'];
  if (s.justify) out.justifyContent = JUSTIFY[s.justify as 'start'];
  if (s.background) out.backgroundColor = color(s.background);
  if (s.border !== undefined || s.borderColor) out.borderColor = color(s.borderColor ?? 'border');
  if (s.clip) out.overflow = 'hidden';
  const turned = [
    s.x !== undefined && { translateX: s.x },
    s.y !== undefined && { translateY: s.y },
    s.rotate !== undefined && { rotate: `${String(s.rotate)}deg` },
    s.scale !== undefined && { scale: s.scale },
  ].filter(Boolean);
  if (turned.length) out.transform = turned;
  return out as ModLayout;
}

const KINDS = { title: Typography.h2, heading: Typography.h3, body: Typography.body, label: Typography.label, caption: Typography.caption } as const;
const WEIGHTS = { regular: '400', medium: '500', bold: '700' } as const;

/** `inside`: a text in a text, which goes on with what is around it. */
export function textStyle(props: Props, color: Paint, inside = false): TextStyle {
  const kind = props.kind as keyof typeof KINDS | undefined;
  const size = props.size as number | undefined;
  return {
    ...(inside && !kind ? null : KINDS[kind ?? 'body']),
    ...(size ? { fontSize: size, lineHeight: Math.round(size * 1.32) } : null),
    ...(props.weight ? { fontWeight: WEIGHTS[props.weight as 'bold'] } : null),
    ...(inside && !props.color ? null : { color: color(props.color ?? (kind === 'caption' ? 'textSecondary' : 'text')) }),
    ...(props.align ? { textAlign: props.align as 'left' } : null),
    ...(props.italic ? { fontStyle: 'italic' } : null),
    ...(props.underline || props.strike ? { textDecorationLine: props.underline && props.strike ? 'underline line-through' : props.underline ? 'underline' : 'line-through' } : null),
  };
}
