/**
 * The look of a few people, for the stand-ins that Godot and Unity have in their editors: there is no JavaScript there to
 * work the colours out, and a game that is made in the violet of Zwo has to be seen in the coral of somebody else.
 */
/** In light and in dark, as the app offers them. */
const PEOPLE = [
  ['Violeta', 'Violet', '#5B3DF5', '#9680FF'],
  ['Coral', 'Coral', '#FF5A5F', '#FF7A7E'],
  ['Azul-petróleo', 'Teal', '#0E9384', '#2DD4BF'],
  ['Azul', 'Blue', '#1D78F2', '#5AA2FF'],
  ['Dourado', 'Gold', '#C98200', '#FFB90F'],
  ['Grafite', 'Graphite', '#171717', '#EDEDED'],
];

/** `colors`: src/colors.ts, as JavaScript. */
export async function looks(colors) {
  const { dress } = await import(`data:text/javascript,${encodeURIComponent(colors)}`);
  const all = (dark) => PEOPLE.map(([, , light, night]) => dress(dark ? night : light, dark));
  return `${JSON.stringify({ names: { pt: PEOPLE.map(([pt]) => pt), en: PEOPLE.map(([, en]) => en) }, light: all(false), dark: all(true) }, null, 1)}\n`;
}
