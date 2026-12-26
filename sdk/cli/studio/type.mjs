/**
 * The typefaces that a theme can ask for, cut down to the letters that the Studio
 * writes with them: whole they are three megabytes, and these are 350 KB. A page
 * takes one only when a theme asks for it.
 */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import subset from 'subset-font';

const require = createRequire(import.meta.url);
/** Where the package of each one is, how its files begin, and the name that the style sheet gives it (stages/theme/theme.css). */
const FACES = [
  ['inter', 'Inter'],
  ['nunito', 'Nunito'],
  ['lora', 'Lora'],
  ['space-grotesk', 'SpaceGrotesk'],
  ['jetbrains-mono', 'JetBrainsMono'],
];
const WEIGHTS = [
  ['400', '400Regular'],
  ['600', '600SemiBold'],
  ['700', '700Bold'],
];
/** What Portuguese and English are written with, and most of their neighbours. */
const LETTERS = [...range(0x20, 0x7e), ...range(0xa0, 0x17f), 0x2010, 0x2013, 0x2014, 0x2018, 0x2019, 0x201a, 0x201c, 0x201d, 0x2022, 0x2026, 0x20ac]
  .map((c) => String.fromCodePoint(c))
  .join('');
function range(from, to) {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/** Cutting takes some seconds and gives the same each time, so what was cut is kept. */
export async function typefaces(outdir) {
  const from = [import.meta.filename, path.join(import.meta.dirname, 'stages/theme/glyphs.ts'), path.join(import.meta.dirname, '../bun.lock')];
  const key = createHash('sha256')
    .update(from.map((f) => readFileSync(f)).join('\n'))
    .digest('hex')
    .slice(0, 16);
  const kept = path.join(import.meta.dirname, '../node_modules/.cache/zwo-type', key);
  if (!existsSync(path.join(kept, 'LICENSES.txt'))) await cut(kept);
  cpSync(kept, path.join(outdir, 'type'), { recursive: true });
}

async function cut(to) {
  mkdirSync(to, { recursive: true });
  const words = [];
  const put = async (name, file, text) =>
    writeFileSync(path.join(to, `${name}.woff2`), await subset(readFileSync(file), text, { targetFormat: 'woff2' }));
  await Promise.all(
    FACES.flatMap(([name, file]) => {
      const home = path.dirname(require.resolve(`@expo-google-fonts/${name}/package.json`));
      words.push(readFileSync(path.join(home, 'LICENSE_FONT'), 'utf8').trim());
      return WEIGHTS.map(([weight, called]) => put(`${name}-${weight}`, path.join(home, called, `${file}_${called}.ttf`), LETTERS));
    }),
  );
  const icons = path.join(path.dirname(require.resolve('@expo/vector-icons/package.json')), 'build/vendor/react-native-vector-icons');
  const glyphs = readFileSync(path.join(import.meta.dirname, 'stages/theme/glyphs.ts'), 'utf8');
  for (const [name, list] of [
    ['Ionicons', 'IONICONS'],
    ['MaterialIcons', 'MATERIAL'],
  ]) {
    const said = new RegExp(`${list}[^{]*{([^}]*)}`).exec(glyphs)[1];
    await put(
      name.toLowerCase(),
      path.join(icons, `Fonts/${name}.ttf`),
      [...said.matchAll(/0x([0-9a-f]+)/g)].map((m) => String.fromCodePoint(parseInt(m[1], 16))).join(''),
    );
  }
  words.push(
    'Ionicons\nCopyright (c) 2015-present Ionic (http://ionic.io/)\nMIT License: https://github.com/ionic-team/ionicons/blob/main/LICENSE',
    'Material Icons\nCopyright Google LLC\nApache License 2.0: https://www.apache.org/licenses/LICENSE-2.0',
  );
  writeFileSync(path.join(to, 'LICENSES.txt'), `Each of these is here with fewer letters than it has.\n\n${words.join('\n\n----\n\n')}\n`);
}
