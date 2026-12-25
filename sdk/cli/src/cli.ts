import { Studio } from './studio/studio.ts';
import { openProject } from './project.ts';
import { langOf, wordsOf } from './lang.ts';

export async function main(argv: string[]): Promise<number> {
  const lang = langOf();
  const w = wordsOf(lang);
  const studio = await Studio.open({ project: openProject(argv[1], process.cwd(), w), lang, w, port: Number(process.env.PORT) || undefined });
  console.log(studio.host.url);
  await new Promise(() => {});
  return 0;
}
