import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Fail } from '../fail.ts';
import { DIST } from '../places.ts';
import type { Play } from '../play/play.ts';
import type { Project } from '../project.ts';
import { hangsIn, readWorldFile, worldsIn, writeWorldFile } from '../studio/worlds.ts';
import type { Hands } from '../world/agent.ts';
import type { Answer, Tool } from './server.ts';

/**
 * The tools with which an agent makes a world (src/world/agent.ts). The kit and three.js come with them, so they are in a file
 * of their own that is read when one of them is first used.
 */
type Module = { Hands: typeof Hands };
let kit: Promise<Module> | undefined;
const theKit = (): Promise<Module> => (kit ??= import(pathToFileURL(path.join(DIST, 'world.mjs')).href) as Promise<Module>);

const world = { type: 'string', description: 'Which world file, as "src/ilha.world.json". Without it, the only one there is.' };
const place = (what: string) => ({ description: `${what} [x, z] stands on what is there, [x, y, z] is exactly there, and the id or the name of a thing is where that is.` });

/** Where the desk has its project, and the page that draws. */
export type Around = { project(): Project; page(): Promise<Play> };

export function worldTools({ project, page }: Around): Tool[] {
  const which = (asked: unknown): string => {
    const all = worldsIn(project()).map((w) => w.file);
    if (typeof asked === 'string') {
      const it = all.find((f) => f === asked) ?? all.find((f) => f.endsWith(`/${asked}`) || f.endsWith(`/${asked}.world.json`));
      if (it) return it;
      throw new Fail('world.none', `There is no world "${asked}".`, { why: all.length ? `There is ${all.join(', ')}.` : undefined });
    }
    if (all.length === 1) return all[0];
    throw new Fail('world.which', all.length ? `Which world? There is ${all.join(', ')}.` : 'This project has no world.', { next: all.length ? undefined : 'zwo new world' });
  };
  const opened = new Map<string, { hands: Hands; hash: string }>();
  /** The world as it is on the disk now, whoever wrote it last. */
  const open = async (asked: unknown) => {
    const file = which(asked);
    const now = readWorldFile(project(), file)!;
    const had = opened.get(file);
    if (had?.hash === now.hash) return { file, ...had };
    const it = { hands: await (await theKit()).Hands.open(now.text, { hands: hangsIn(project()) }), hash: now.hash };
    opened.set(file, it);
    return { file, ...it };
  };
  const looks = (f: (h: Hands, given: Record<string, unknown>) => string) => async (given: Record<string, unknown>) => f((await open(given.world)).hands, given);
  /** Does something in a world and writes it. What went wrong half way is as if it had not been. */
  const does = (f: (h: Hands, given: Record<string, unknown>) => string) => async (given: Record<string, unknown>) => {
    const { file, hands, hash } = await open(given.world);
    let said: string;
    try {
      said = f(hands, given);
    } catch (e) {
      opened.delete(file);
      throw e;
    }
    const got = writeWorldFile(project(), file, hands.text, hash);
    if (!got || got.text !== undefined) {
      opened.delete(file);
      throw new Fail('world.changed', 'Somebody changed this world at the same moment, and nothing was written.', { next: 'Look at it again, and then do it again.' });
    }
    opened.set(file, { hands, hash: got.hash });
    return said || 'Nothing changed.';
  };
  const near = { ...place('Only what is near a place.') };
  return [
    {
      name: 'world_look',
      title: 'Read a world',
      description:
        'A 3D world of the project in words: its ground from above as heights and kinds, its air, and every thing with its id, place and what it does. Metres, y up; x goes from west to east and z from north to south. Begin here, and use world_see for a picture.',
      input: { type: 'object', properties: { world, near, r: { type: 'number', description: 'So many metres around "near". 20 without it.' }, piece: { type: 'string', description: 'Only pieces with this in their name, like "coin" or "tree".' }, name: { type: 'string', description: 'Only things with this name or tag.' } } },
      looks: true,
      run: looks((h, given) => h.tells(given)),
    },
    {
      name: 'world_see',
      title: 'See a world',
      description: 'A picture of a world, drawn as a phone draws it. Without "at" all of it is seen. Look after each change: what is beautiful is only known by seeing it.',
      input: {
        type: 'object',
        properties: {
          world,
          at: place('What is looked at.'),
          side: { type: 'string', enum: ['south', 'southeast', 'east', 'northeast', 'north', 'northwest', 'west', 'southwest', 'above'], description: 'From which side. South without it.' },
          far: { type: 'number', minimum: 2, maximum: 400, description: 'How many metres away. As far as it takes without it.' },
          high: { type: 'number', minimum: -20, maximum: 88, description: 'Degrees over the horizon. 28 without it; 8 is as a person sees it.' },
          dark: { type: 'boolean', description: 'In a dark theme, where a sky that is "theme" is a night.' },
        },
      },
      looks: true,
      run: async (given): Promise<Answer> => {
        const { file, hands } = await open(given.world);
        const at = given.at === undefined ? null : hands.where(given.at);
        const play = await page();
        const picture = await play.page.world(file, { at, side: String(given.side ?? 'south'), far: (given.far as number | undefined) ?? null, high: (given.high as number | undefined) ?? null, dark: !!given.dark });
        return { content: [{ type: 'image', data: picture.split(',')[1], mimeType: 'image/jpeg' }] };
      },
    },
    {
      name: 'world_pieces',
      title: 'Pieces of the kit',
      description: 'The pieces that a world is made of, found by any word in Portuguese or English ("tree", "saltar", "casa"), with their size, options and what they do. A model of the project, casa.glb, is the piece my.casa.',
      input: { type: 'object', properties: { search: { type: 'string', description: 'What you look for.' }, group: { type: 'string', enum: ['play', 'nature', 'land', 'houses', 'street', 'things', 'light', 'water', 'rides'], description: 'All of one group.' } } },
      looks: true,
      run: async (given) => (await theKit()).Hands.pieces(given),
    },
    {
      name: 'world_change',
      title: 'Put, change and take away',
      description: `Many things at once, in one step that a person can undo in the Studio. "put": [{ piece, at, turn?, face?, size?, color?, name?, tags?, with?, does?, still?, ghost? }]. With "at": [x, z] it stands by itself on the ground, a table or a roof, and pads float where one jumps to them. "face" is a place that it looks to. "change": [{ id, … }] with only what is new; "does": { "spin": null } takes a doing away. "remove": ids, names or tags.
What things do: move { by: [x,y,z], in: s, wait?, way: back|loop|once }, spin { in: s, around: x|y|z }, swing { angle, in }, blink { on, off }, crumble { after, back }, bounce { high }, push { by }, slip { much }, take { gives: { moedas: 1 }, back? }, check { n }, hurt { how: back|out }, finish {}, send { to: name }, opens { by, when: near|button|{ moedas: 10 }, button?: name, stays }, button { for: name }, says { text: { pt, en }, near }, sits {}, climbs {}, rides { speed, seats, kind }, sound { file }.
A person jumps 1.6 m up and 4.5 m far. Use world_check after it.`,
      input: {
        type: 'object',
        properties: {
          world,
          put: { type: 'array', items: { type: 'object' }, description: 'New things.' },
          change: { type: 'array', items: { type: 'object' }, description: 'Things that are there, by id or name, with what is new in each.' },
          remove: { type: 'array', items: { type: 'string' }, description: 'Ids, names or tags.' },
          rules: { description: 'How it is played, with what is new: { wins: { who: first|most|fewest|last|longest|nobody, of?: "moedas" }, round: { lasts, count, least, rest }, lives: { n }, back: { to: check|start }, teams: { colors: ["coral", "sea"] }, podium: false }. One sentence is enough. null for one of them takes it away, and null for all takes all away.' },
          together: { type: 'array', items: { type: 'string' }, description: 'Ids of things that go together from now on, for whoever moves them in the Studio.' },
        },
      },
      run: does((h, given) => [given.put || given.change || given.remove || given.rules !== undefined ? h.change(given) : '', given.together ? h.together(given.together) : ''].filter(Boolean).join('\n')),
    },
    {
      name: 'world_ground',
      title: 'Shape and paint the ground',
      description: `Gestures on the ground, one after the other, in one step. Each is an object with "tool" and "at": [x, z], or "along": [[x, z], …] for a path or a ridge, and "r", its radius in metres:
begin { recipe: island|hills|canyon|flat|sky, seed, side, grows? } is another ground, and what was built stays; raise { by: metres, below zero for a hollow }; flat { to?: height }; smooth { much }; rough { much }; paint { kind: grass|dry|sand|red|earth|stone|path|snow|mud|moss|flowers|tiles }; sow { mix: wood|palms|dry|pines|meadow|stones, many }; water { high: metres or null }.
What stands on the ground goes up and down with it.`,
      input: { type: 'object', properties: { world, do: { type: 'array', items: { type: 'object' }, description: 'The gestures, in order.' } }, required: ['do'] },
      run: does((h, given) => h.ground(given.do)),
    },
    {
      name: 'world_air',
      title: 'Air, and where people begin',
      description: 'The light of a world, its clouds, haze and wind (0 to 1), its name, and the places where people begin.',
      input: {
        type: 'object',
        properties: {
          world,
          look: { type: 'string', enum: ['theme', 'morning', 'noon', 'sunset', 'night', 'storm', 'dream'], description: '"theme" is day for whoever uses a light theme, and night for a dark one.' },
          clouds: { type: 'number', minimum: 0, maximum: 1 },
          haze: { type: 'number', minimum: 0, maximum: 1 },
          wind: { type: 'number', minimum: 0, maximum: 1 },
          name: { type: 'string', description: 'Up to 40 letters.' },
          starts: { type: 'array', items: { type: 'object' }, description: '[{ "at": [x, z], "turn": degrees }], up to 16. 0 looks south, 90 east, 180 north.' },
        },
      },
      run: does((h, given) => h.air(given)),
    },
    {
      name: 'world_check',
      title: 'What is wrong, and what is got to',
      description: 'What does not work in a world: coins that nobody gets to and by how much, doors without a button, people who begin in the water, too much for a phone. "fix" puts right the numbers of the last answer. With "from" and "to" it says whether a person jumps from one thing to the other.',
      input: {
        type: 'object',
        properties: {
          world,
          fix: { type: 'array', items: { type: 'integer' }, description: 'Numbers of the list to put right.' },
          from: { type: 'string', description: 'Id or name of a thing.' },
          to: { type: 'string', description: 'Id or name of another.' },
        },
      },
      run: (given) => (given.fix ? does((h, g) => h.check(g)) : looks((h, g) => h.check(g)))(given),
    },
  ];
}
