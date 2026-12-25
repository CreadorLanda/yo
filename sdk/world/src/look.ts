/**
 * What a person looks like, as a short text that travels with them: `1.s2h3k1f0t2b1s0w0.5B3DF5.FFB90F`.
 * One letter for each choice and a number of its list, and then their two colours. What an
 * app does not know yet is left as it would be without it, so a new hat breaks no old game.
 */
export type PersonLook = {
  /** 0 to 7, from the darkest to the palest. */
  skin: number;
  hair: number;
  hairColor: number;
  face: number;
  top: number;
  bottom: number;
  shoes: number;
  /** Something on the head or on the face: 0 is nothing. */
  wear: number;
  /** `#RRGGBB` of the top, and of the rest. */
  main: string;
  other: string;
};
