/**
 * The page of a phone with a mod, for the Studio: the app's own pieces (mobile/components/mods),
 * drawn by react-native-web. What the app takes from the phone has a stand-in in shims/.
 *
 *   node studio/mod-phone/build.mjs [folder]
 *
 * `build.mjs` of the command line calls `modPhone()`.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const here = import.meta.dirname;
const cli = path.join(here, '../..');
const mobile = path.join(cli, '../../mobile');
/** What the page needs is among the packages of the command line. In a checkout where the app is installed, that will do. */
const homes = [cli, mobile];
const find = (name) => {
  for (const home of homes) {
    try {
      return createRequire(path.join(home, 'package.json')).resolve(name);
    } catch {
      // The next one.
    }
  }
  throw new Error(`"${name}" is not installed. Run "bun install" in sdk/cli.`);
};

const shim = (name) => path.join(here, 'shims', name);
/** What the app has and a page does not, or has in another way. */
const STANDS_IN = {
  '@/hooks/use-theme': shim('theme.tsx'),
  '@/hooks/use-reduce-motion': shim('reduce-motion.ts'),
  '@/data/theme-store': shim('theme-store.ts'),
  '@/components/ui/avatar': shim('avatar.tsx'),
  '@/i18n': shim('i18n.ts'),
  '@expo/vector-icons/Ionicons': shim('ionicons.tsx'),
  'expo-image': shim('expo-image.tsx'),
  'expo-haptics': shim('haptics.ts'),
};
/** The parts of the app's words that are said here. */
const SAYS = { mods: true, creations: true, common: true, chat: ['attach', 'send', 'composer_placeholder'] };
const ENDS = ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.mjs', '.js', '.json'];

const app = (esbuild) => ({
  name: 'the-app-in-a-page',
  setup(build) {
    build.onResolve({ filter: /.*/ }, async ({ path: at, resolveDir, kind, pluginData }) => {
      if (pluginData === 'done' || kind === 'entry-point') return;
      if (STANDS_IN[at]) return { path: STANDS_IN[at] };
      if (at === 'react-native') return { path: shim('letters.tsx') };
      if (at.startsWith('@/')) return again(`./${at.slice(2)}`, mobile);
      if (at.startsWith('.') || at.startsWith('/')) return;
      // Always the same copy of each package, whoever asks: two of React do not know each other.
      const inside = resolveDir.includes('node_modules');
      for (const home of inside ? [resolveDir] : homes) {
        const got = await again(at, home);
        if (!got.errors?.length) return got;
      }
    });
    const again = async (at, resolveDir) => {
      const got = await build.resolve(at, { resolveDir, kind: 'import-statement', pluginData: 'done' });
      return got.errors.length ? { errors: got.errors } : { path: got.path, sideEffects: got.sideEffects };
    };
    // The words of the whole app are a quarter of a megabyte, and this page says a few of them.
    build.onLoad({ filter: /i18n\/locales\/(pt|en)\.ts$/ }, async ({ path: file }) => {
      const { code } = await esbuild.transform(readFileSync(file, 'utf8'), { loader: 'ts', format: 'esm' });
      const { default: all } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
      const said = Object.entries(SAYS).map(([k, only]) => [k, only === true ? all[k] : Object.fromEntries(only.map((name) => [name, all[k][name]]))]);
      return { contents: JSON.stringify(Object.fromEntries(said)), loader: 'json' };
    });
    // What moves on the thread that draws is marked by a plugin of Babel, as in the app.
    const marked = new RegExp(`^${mobile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/(components|hooks)/.*\\.tsx?$`);
    build.onLoad({ filter: marked }, async ({ path: file }) => {
      const source = readFileSync(file, 'utf8');
      const loader = file.endsWith('x') ? 'tsx' : 'ts';
      if (!source.includes('react-native-reanimated')) return { contents: source, loader };
      const { transformAsync } = createRequire(find('@babel/core'))('@babel/core');
      const { code } = await transformAsync(source, {
        filename: file, babelrc: false, configFile: false,
        presets: [[find('@babel/preset-typescript'), { allExtensions: true, isTSX: loader === 'tsx' }]],
        plugins: [find('@babel/plugin-syntax-jsx'), find('react-native-worklets/plugin')],
      });
      return { contents: code, loader: 'jsx' };
    });
  },
});

export const modPhone = (esbuild, { outdir, minify = true }) => ({
  entryPoints: { 'mod-phone': path.join(here, 'main.tsx') },
  outdir,
  bundle: true,
  format: 'esm',
  jsx: 'automatic',
  minify,
  sourcemap: minify ? false : 'inline',
  legalComments: 'none',
  logLevel: 'warning',
  target: ['chrome100', 'firefox110', 'safari16'],
  resolveExtensions: ENDS,
  mainFields: ['browser', 'module', 'main'],
  conditions: ['browser', 'import'],
  define: { 'process.env.NODE_ENV': minify ? '"production"' : '"development"', __DEV__: 'false', global: 'globalThis', 'process.env.EXPO_OS': '"web"' },
  // Libraries that were written for a bundler of Node ask for it by name.
  banner: { js: 'globalThis.process ??= { env: {} };' },
  loader: { '.js': 'jsx', '.ttf': 'file', '.png': 'dataurl' },
  plugins: [app(esbuild)],
  tsconfigRaw: { compilerOptions: { strict: true, jsx: 'react-jsx' } },
});

/** What lies beside the page. */
export function modPhoneFiles(outdir) {
  mkdirSync(outdir, { recursive: true });
  copyFileSync(path.join(here, 'index.html'), path.join(outdir, 'mod-phone.html'));
  copyFileSync(path.join(mobile, 'modules/zwo-engine/engine.wasm'), path.join(outdir, 'engine.wasm'));
  copyFileSync(path.join(path.dirname(find('@expo/vector-icons/package.json')), 'build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf'), path.join(outdir, 'ionicons.ttf'));
  if (existsSync(path.join(here, 'sample.jpg'))) copyFileSync(path.join(here, 'sample.jpg'), path.join(outdir, 'sample.jpg'));
}

if (process.argv[1] === import.meta.filename) {
  const outdir = path.resolve(process.argv[2] ?? path.join(cli, 'dist/studio'));
  const esbuild = createRequire(process.env.ESBUILD_FROM ?? path.join(cli, 'package.json'))('esbuild');
  modPhoneFiles(outdir);
  const { metafile } = await esbuild.build({ ...modPhone(esbuild, { outdir, minify: !process.argv.includes('--plain') }), metafile: true });
  const [out] = Object.entries(metafile.outputs);
  console.log(`${path.basename(out[0])}: ${Math.round(out[1].bytes / 1024)} KB`);
  if (process.argv.includes('--what')) {
    const by = {};
    for (const [f, { bytesInOutput }] of Object.entries(out[1].inputs)) {
      const name = /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(f)?.[1] ?? f.split('/').slice(-3).join('/');
      by[name] = (by[name] ?? 0) + bytesInOutput;
    }
    for (const [n, b] of Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`${Math.round(b / 1024)} KB  ${n}`);
  }
}
