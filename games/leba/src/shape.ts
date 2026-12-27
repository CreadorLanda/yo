// The garage: what each car is like. Where its wheels are on the model (blender/), how much room it takes, and how it goes.
export type Make = {
  id: string;
  name: string;
  front: number;
  rear: number;
  wide: number;
  wheel: number;
  /** Half of how wide and how long it is, and how high. */
  half: number;
  long: number;
  tall: number;
  /** What holds, what stops, and what is reached. */
  grip: number;
  brakes: number;
  gas: number;
  most: number;
  /** How much earth takes from it: 1 for one that wants a road. */
  soft: number;
  /** How the others drive against it, so that there is a race. */
  pace: number;
  /** How high its engine sings. */
  note: number;
  /** Who drew it, where it was not us. The licence, CC BY, asks for it to be said. */
  by?: string;
  /** One wheel in front, that turns with a handlebar. */
  three?: boolean;
};

export const MAKES: Make[] = [
  { id: 'car', name: 'Leba 244', front: 1.285, rear: -1.285, wide: 0.806, wheel: 0.328, half: 0.93, long: 2.05, tall: 1.35, grip: 15.5, brakes: 15, gas: 9.4, most: 58, soft: 1, pace: 1, note: 1 },
  { id: 'kupapata', name: 'Kupapata', front: 1.24, rear: -0.98, wide: 0.545, wheel: 0.3, half: 0.68, long: 1.75, tall: 1.6, grip: 10.8, brakes: 10.5, gas: 6.4, most: 33, soft: 0.8, pace: 0.7, note: 1.55, three: true },
  { id: 'coupe', name: 'Muxima', front: 1.318, rear: -1.238, wide: 0.795, wheel: 0.326, half: 0.93, long: 2.26, tall: 1.26, grip: 15, brakes: 14.6, gas: 9.8, most: 61, soft: 1.2, pace: 0.94, note: 0.92, by: 'Blueberry12' },
  { id: 'sedan', name: 'Catumbela', front: 1.33, rear: -1.37, wide: 0.78, wheel: 0.324, half: 0.9, long: 2.31, tall: 1.47, grip: 13.6, brakes: 13.4, gas: 8, most: 51, soft: 1, pace: 0.9, note: 1.04, by: 'armoredwave' },
  { id: 'hatch', name: 'Kandengue', front: 1.3, rear: -1.15, wide: 0.712, wheel: 0.283, half: 0.84, long: 2, tall: 1.49, grip: 13.9, brakes: 13.6, gas: 7.6, most: 46, soft: 1, pace: 0.87, note: 1.22, by: 'I95XP' },
  { id: 'trail', name: 'Iona', front: 1.225, rear: -1.035, wide: 0.752, wheel: 0.358, half: 0.87, long: 1.95, tall: 1.88, grip: 12.6, brakes: 12.4, gas: 7.9, most: 44, soft: 0.25, pace: 0.83, note: 0.68, by: 'maxipub' },
  { id: 'van', name: 'Candongueiro', front: 1.42, rear: -1.15, wide: 0.735, wheel: 0.335, half: 0.86, long: 2.35, tall: 1.98, grip: 12.4, brakes: 12.5, gas: 7.4, most: 47, soft: 1, pace: 0.84, note: 0.8 },
  { id: 'jeep', name: 'Palanca', front: 1.72, rear: -1.56, wide: 0.915, wheel: 0.468, half: 1.1, long: 2.4, tall: 1.95, grip: 13.0, brakes: 13, gas: 8.6, most: 49, soft: 0.3, pace: 0.87, note: 0.62 },
  { id: 'lux', name: 'Kianda', front: 1.69, rear: -1.435, wide: 0.806, wheel: 0.362, half: 0.95, long: 2.62, tall: 1.45, grip: 14.2, brakes: 14.2, gas: 9.2, most: 62, soft: 1.1, pace: 0.95, note: 0.86 },
  { id: 'suv', name: 'Welwitschia', front: 1.6, rear: -1.25, wide: 0.84, wheel: 0.412, half: 1.0, long: 2.56, tall: 1.88, grip: 13.5, brakes: 13.6, gas: 8.9, most: 54, soft: 0.55, pace: 0.91, note: 0.72 },
];
export const RALLY = MAKES[0];
