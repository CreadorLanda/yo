// Makes the runtime that the app gives to the engine before a mod, the worker that holds an engine in a
// browser, and the types for creators.
//
//   node build.mjs            writes them
//   node build.mjs --check    says whether what the app carries is what comes out
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const HERE = dirname(fileURLToPath(import.meta.url));
const MOBILE = join(HERE, '../../mobile');
const check = process.argv.includes('--check');

const bundle = async (entry, options = {}) => {
  const { outputFiles } = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    legalComments: 'none',
    charset: 'utf8',
    alias: { '@': MOBILE },
    ...options,
  });
  return outputFiles[0].text;
};
const runtime = await bundle(join(HERE, 'src/runtime/boot.ts'));
const worker = await bundle('worker', {
  stdin: { contents: "import { listen } from '@/data/mods/engine/worker'; listen(self);", resolveDir: MOBILE, loader: 'ts' },
  entryPoints: undefined,
});
const asModule = (name, what, text) => `// Written by sdk/mod/build.mjs. ${what}\nexport const ${name} = ${JSON.stringify(text)};\n`;
const made = {
  [join(MOBILE, 'data/mods/gen/runtime.ts')]: asModule('RUNTIME', 'What runs in the engine before a mod: sdk/mod/src/runtime.', runtime),
  [join(MOBILE, 'data/mods/gen/worker.ts')]: asModule('WORKER', 'An engine in a browser: data/mods/engine/worker.ts.', worker),
};

if (check) {
  const old = Object.entries(made).filter(([file, text]) => !existsSync(file) || readFileSync(file, 'utf8') !== text);
  if (old.length) {
    console.error(`Not in date: ${old.map(([f]) => f.slice(MOBILE.length + 1)).join(', ')}. Run "bun run build" in sdk/mod.`);
    process.exit(1);
  }
  console.log('What the app carries is in date.');
  process.exit(0);
}

for (const [file, text] of Object.entries(made)) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}
const dist = join(HERE, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
writeFileSync(join(dist, 'runtime.js'), runtime);
writeFileSync(
  join(dist, 'only-in-zwo.js'),
  "throw new Error('This only runs inside Zwo. Use \"zwo dev\" to see your mod, and \"@zwosocial/mod/testing\" to test it.');\n",
);
execFileSync('node', [join(HERE, 'node_modules/typescript/bin/tsc'), '-p', HERE, '--noEmit', 'false', '--emitDeclarationOnly', '--outDir', dist], { stdio: 'inherit' });
// What is there without an import comes with whatever is imported.
copyFileSync(join(HERE, 'src/globals.d.ts'), join(dist, 'globals.d.ts'));
for (const name of ['index', 'chat', 'ui', 'game', 'storage', 'net', 'device', 'jsx-runtime']) {
  const file = join(dist, `${name}.d.ts`);
  writeFileSync(file, `/// <reference path="./globals.d.ts" />\n${readFileSync(file, 'utf8')}`);
}
// For the tests of a mod: the engine, the runtime and the app's end of the line, for Node.
const testing = await bundle(join(HERE, 'testing/index.ts'), { format: 'esm', platform: 'node', target: 'node20', external: ['esbuild'] });
writeFileSync(join(dist, 'testing.js'), testing);
copyFileSync(join(MOBILE, 'modules/zwo-engine/engine.wasm'), join(dist, 'engine.wasm'));
writeFileSync(
  join(dist, 'testing.d.ts'),
  `${readFileSync(join(HERE, 'testing/types.ts'), 'utf8')}\nexport declare const group: MakeGroup;\nexport declare const phone: MakePhone;\n`,
);
console.log(`runtime: ${Math.round(runtime.length / 1024)} KB, worker: ${Math.round(worker.length / 1024)} KB`);
