/**
 * A phone's own clock, as far from the others' as those of real people are, in
 * ms. Whoever compares `Date.now()` between two phones finds out here, and not
 * after it is in the gallery. The first one is right.
 */
export const skewOf = (id: number): number => [0, 1370, -840, 2210, -1930, 460, -2600, 3050][(id - 1) % 8];
