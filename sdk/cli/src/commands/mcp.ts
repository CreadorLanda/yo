import path from 'node:path';
import { EXIT } from '../fail.ts';
import { Desk } from '../mcp/tools.ts';
import { resources } from '../mcp/resources.ts';
import { serve } from '../mcp/server.ts';
import { versionOf } from '../places.ts';
import type { Run } from '../run.ts';

/** Told to every agent that connects, so it is short: what this is, and the way of working that goes well. */
const HOW = `Zwo is a messenger where people play games together. With these tools you make a game (or another creation), run it on 1 to 8 phones that are in the same room, touch it, look at it and test it.
Work like this: read the resource zwo://types/games, edit files, then "look". After each change look again, on a small phone, in dark, in the other language and with two phones or more. A game runs in a closed page: no network, no localStorage, no other origins; use zwo.storage and zwo.rooms.
Before saying that it is done: "run_tests", "check", and "frames" with slow phones. You cannot send to the review: "submit" gives the command for the person to type.`;

/** Offers the Studio to a coding agent, over its standard input and output. Nothing else may be written there. */
export async function mcp(run: Run): Promise<number> {
  const { args, flags, cwd } = run;
  const desk = new Desk(run, { folder: path.resolve(cwd, args[0] ?? '.'), show: !!flags.show, yes: !!flags.yes });
  const end = () => void desk.close().finally(() => process.exit(EXIT.ok));
  process.once('SIGINT', end);
  process.once('SIGTERM', end);
  await serve({ name: 'zwo', version: versionOf(), instructions: HOW, tools: desk.tools(), resources: resources() });
  await desk.close();
  return EXIT.ok;
}
