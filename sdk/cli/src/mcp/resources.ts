import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DIST, HOME } from '../places.ts';
import type { Resource } from './server.ts';

/** What an agent has to know and cannot guess: how a game talks to Zwo, how a test is written, how all of this works. */
export function resources(): Resource[] {
  const games = path.join(DIST, 'packages/games');
  const all: (Omit<Resource, 'read'> & { files: string[] })[] = [
    {
      uri: 'zwo://guide',
      name: 'Guide',
      description: 'The command line and the Studio: projects, commands, tests.',
      mimeType: 'text/markdown',
      files: [path.join(HOME, 'README.md')],
    },
    {
      uri: 'zwo://games',
      name: 'Games',
      description: 'How a game talks to Zwo: who plays, rooms, boards, storage. Read it before writing a game.',
      mimeType: 'text/markdown',
      files: [path.join(games, 'README.md')],
    },
    {
      uri: 'zwo://types/games',
      name: 'Types of @zwosocial/games',
      description: 'Everything that a game can ask of Zwo, with a word on each.',
      mimeType: 'text/plain',
      files: [path.join(games, 'dist/types.d.ts')],
    },
    {
      uri: 'zwo://types/test',
      name: 'Types of zwo/test',
      description: 'What a test can do with each phone.',
      mimeType: 'text/plain',
      files: [path.join(DIST, 'test.d.ts')],
    },
    {
      uri: 'zwo://mods',
      name: 'Mods',
      description: 'How a mod is made: messages, commands, screens.',
      mimeType: 'text/markdown',
      files: [path.join(DIST, 'packages/mod/README.md')],
    },
  ];
  return all
    .filter((r) => r.files.every((f) => existsSync(f)))
    .map(({ files, ...r }) => ({ ...r, read: () => files.map((f) => readFileSync(f, 'utf8')).join('\n\n') }));
}
