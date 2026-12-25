import { useWindowDimensions } from 'react-native';

import { Spacing } from '@/constants/theme';

/** On a wide screen what is read keeps to the middle. */
const MOST = 1120;

/** Where the gallery begins, from the side of a page this wide. Every row begins there, and the ones that go on do it past the side of the glass. */
export const edgeOf = (width: number): number => Math.max(Spacing.lg, Math.round((width - MOST) / 2) + Spacing.lg);

export const useEdge = (): number => edgeOf(useWindowDimensions().width);
