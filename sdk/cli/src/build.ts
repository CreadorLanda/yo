import * as esbuild from 'esbuild';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { carriedModule } from './carried.ts';
import { Fail } from './fail.ts';
import { packed, readFolder, sha256, treeHash, withoutAside, type Package } from './files.ts';
import { editJson, readJson } from './json.ts';
import type { Words } from './lang.ts';
import { GAME_FILE, kindOf, MOD_FILE, type Project } from './project.ts';
import { worldModule } from './studio/worlds.ts';
import type { Kind, Manifest, Problem } from './types.ts';

export type Built = {
  files: Package;
  /** Null when it cannot be read; `problems` then says why. */
  manifest: Manifest | null;
  kind: Kind;
  /** From each file that was put together to where its lines come from. They never go in the package. */
  maps: Map<string, string>;
  problems: Problem[];
  /** Files outside the project that went into it. */
  outside: string[];
  /** The worlds that went into it, and a hash of all that is not one. Only while it is being made. */
  worlds?: { files: string[]; rest: string };
};

export type Builder = { build(): Promise<Built>; close(): Promise<void> };

/**
 * What a phone can still be running: the web view of an Android 11 that was
 * never updated, and an iPhone on iOS 15.
 */
const PHONES = ['chrome83', 'safari15'];
/** Files that a program names in an import and wants the address of. */
const FILES = [
  ...['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'svg', 'ico'],
  ...['mp3', 'ogg', 'wav', 'm4a', 'aac', 'mp4', 'webm'],
  ...['ttf', 'otf', 'woff', 'woff2', 'fnt'],
  ...['glb', 'gltf', 'bin', 'hdr', 'ktx2', 'basis', 'wasm', 'data', 'pck'],
];
const TEXTS = ['txt', 'glsl', 'vert', 'frag', 'wgsl', 'atlas', 'csv'];
const LOADERS: Record<string, esbuild.Loader> = {
  ...Object.fromEntries(FILES.map((e) => [`.${e}`, 'file' as const])),
  ...Object.fromEntries(TEXTS.map((e) => [`.${e}`, 'text' as const])),
};

/**
 * `await zwo.ready()` is the first line of many games, and a phone only takes it
 * at the top of a program from Chrome 89 on. Such a program goes inside a
 * function, where every phone takes it.
 */
const WAITS = {
  format: 'esm',
  supported: { 'top-level-await': true },
  banner: { js: '"use strict";(async()=>{' },
  footer: { js: '})();' },
} as const satisfies esbuild.BuildOptions;

/** Asks for the first file of a program and nothing of it, so that what it exports is not left over at the end. */
const START = 'zwo-start';
const startOf = (entry: string): esbuild.Plugin => ({
  name: START,
  setup(build) {
    build.onResolve({ filter: new RegExp(`^${START}$`) }, () => ({ path: START, namespace: START }));
    build.onLoad({ filter: /.*/, namespace: START }, () => ({ contents: `import ${JSON.stringify(entry)};`, resolveDir: path.dirname(entry) }));
  },
});

const LINES_AROUND = 2;
/** What is put together by a machine is all in one line, and nobody reads that. */
const LONG = 240;
export function linesAround(text: string, line: number, more = LINES_AROUND): { line: number; text: string }[] {
  const all = text.split(/\r?\n/);
  const first = Math.max(1, line - more);
  return all.slice(first - 1, line + more).map((t, i) => ({ line: first + i, text: t.length > LONG ? `${t.slice(0, LONG)}…` : t }));
}

/** A package that the project asks for and that was never installed: that is all there is to say, once, wherever it was looked for. */
function missingOf(errors: readonly esbuild.Message[], root: string): string | null {
  let asked: Record<string, string> = {};
  try {
    const { dependencies, devDependencies } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as Record<string, Record<string, string> | undefined>;
    asked = { ...dependencies, ...devDependencies };
  } catch {
    return null;
  }
  for (const { text } of errors) {
    const name = /^Could not resolve "((?:@[\w.-]+\/)?[\w.-]+)/.exec(text)?.[1];
    if (name && name in asked && !existsSync(path.join(root, 'node_modules', name, 'package.json'))) return name;
  }
  return null;
}

function problemOf(m: esbuild.Message, level: Problem['level'], root: string): Problem {
  const at = m.location;
  const file = at && path.resolve(root, at.file);
  const inside = file && existsSync(file) ? readFileSync(file, 'utf8') : null;
  return {
    level,
    text: m.text,
    ...(at ? { file: at.file.replaceAll('\\', '/'), line: at.line, column: at.column + 1, length: at.length } : {}),
    ...(at && inside !== null ? { around: linesAround(inside, at.line) } : {}),
    ...(m.notes.length ? { notes: m.notes.map((n) => n.text).filter(Boolean) } : {}),
  };
}

/** What is common to every project: the manifest that ended up in the package, read. */
function finish(files: Package, project: Project, w: Words): Pick<Built, 'files' | 'manifest' | 'kind' | 'problems'> {
  const name = files.has(GAME_FILE) ? GAME_FILE : files.has(MOD_FILE) ? MOD_FILE : path.basename(project.manifest);
  const file = files.get(name);
  const shown = path.relative(project.root, project.manifest).replaceAll('\\', '/');
  if (!file)
    return {
      files,
      manifest: null,
      kind: kindOf(name, null),
      problems: [{ level: 'error', text: w.project.noManifest(path.relative(project.root, project.out) || '.') }],
    };
  const text = Buffer.from(file.read()).toString('utf8');
  const got = readJson(text);
  if ('error' in got) {
    const { line, column, what } = got.error;
    return {
      files,
      manifest: null,
      kind: kindOf(name, null),
      problems: [{ level: 'error', text: w.project.jsonWhy[what], file: shown, line, column, around: linesAround(text, line) }],
    };
  }
  const isObject = typeof got.value === 'object' && got.value !== null && !Array.isArray(got.value);
  const manifest = isObject ? (got.value as Manifest) : null;
  return {
    files,
    manifest,
    kind: kindOf(name, manifest),
    problems: isObject ? [] : [{ level: 'error', text: w.project.notObject(shown), file: shown }],
  };
}

/**
 * The modules of the app that a mod uses, which stay outside its bundle and go in its
 * manifest. The package itself and what JSX turns into are asked for by the compiler and
 * not by whoever wrote the mod: every app has them, and they have no version of their own.
 */
const COMPILED = /\/jsx(-dev)?-runtime$/;
function modulesOf(meta: esbuild.Metafile): string[] {
  const all = Object.values(meta.outputs).flatMap((o) => o.imports.filter((i) => i.external).map((i) => i.path));
  return [...new Set(all)].filter((m) => m.startsWith('@zwosocial/mod/') && !COMPILED.test(m)).sort();
}

/** Puts a project together, again and again. Made once, since the second time is much faster than the first. */
export function builderOf(project: Project, { dev = false, maps: mapped = dev }: { dev?: boolean; maps?: boolean }, w: Words): Builder {
  if (project.how !== 'build') {
    return {
      async build() {
        if (!existsSync(project.out)) throw new Fail('build.none', w.project.notExported(path.relative(project.root, project.out)));
        const all = await readFolder(project.out);
        const files = project.how === 'folder' ? withoutAside(all) : all;
        // What an engine exports knows nothing of us: the manifest and the pictures lie beside it.
        if (project.public) for (const [name, f] of await readFolder(project.public)) files.set(name, f);
        else if (project.how === 'run' && !files.has(path.basename(project.manifest)) && existsSync(project.manifest))
          files.set(path.basename(project.manifest), packed(path.basename(project.manifest), readFileSync(project.manifest)));
        return { ...finish(files, project, w), maps: new Map(), outside: [] };
      },
      close: async () => {},
    };
  }

  const isMod = path.basename(project.manifest) === MOD_FILE;
  const entry = project.entry!;
  const name = path.basename(entry).replace(/\.[cm]?[jt]sx?$/, '');
  const options = (waits: boolean): esbuild.BuildOptions & { metafile: true; write: false } => ({
    absWorkingDir: project.root,
    entryPoints: [{ in: waits ? START : entry, out: name }],
    outdir: project.out,
    bundle: true,
    write: false,
    metafile: true,
    logLevel: 'silent',
    assetNames: 'assets/[name]-[hash]',
    loader: LOADERS,
    minify: !dev,
    // The notice of a library goes wherever the library goes.
    legalComments: 'eof',
    sourcemap: mapped ? 'external' : false,
    define: { 'process.env.NODE_ENV': dev ? '"development"' : '"production"' },
    ...(isMod
      ? {
          format: 'esm' as const,
          platform: 'neutral' as const,
          mainFields: ['module', 'main'],
          target: 'es2022',
          jsx: 'automatic' as const,
          jsxImportSource: '@zwosocial/mod',
          external: ['@zwosocial/mod', '@zwosocial/mod/*'],
        }
      : { platform: 'browser' as const, target: PHONES, plugins: [startOf(entry), carriedModule, ...(dev ? [worldModule(project.root)] : [])], ...(waits ? WAITS : { format: 'iife' as const }) }),
  });
  let made: { waits: boolean; context: esbuild.BuildContext<ReturnType<typeof options>> } | null = null;
  const rebuild = async (waits: boolean) => {
    if (made?.waits !== waits) {
      await made?.context.dispose();
      made = { waits, context: await esbuild.context(options(waits)) };
    }
    return made.context.rebuild();
  };

  return {
    async build() {
      const files = existsSync(project.public!) ? await readFolder(project.public!) : new Map();
      const manifestName = path.basename(project.manifest);
      if (!files.has(manifestName) && existsSync(project.manifest)) files.set(manifestName, packed(manifestName, readFileSync(project.manifest)));
      const beside = dev ? treeHash(files.values()) : '';
      let worlds: Built['worlds'];
      const maps = new Map<string, string>();
      const problems: Problem[] = [];
      let outside: string[] = [];
      let modules: string[] = [];
      try {
        const got = await rebuild(made?.waits ?? false).catch((e: Partial<esbuild.BuildFailure>) => {
          if (isMod || made?.waits || !e.errors?.some((m) => m.text.startsWith('Top-level await'))) throw e;
          return rebuild(true);
        });
        for (const m of got.warnings) problems.push(problemOf(m, 'warning', project.root));
        for (const f of got.outputFiles) {
          const name = path.relative(project.out, f.path).replaceAll('\\', '/');
          if (name.endsWith('.map')) maps.set(name.slice(0, -4), f.text);
          else if (files.has(name)) problems.push({ level: 'error', text: w.project.twice(name) });
          else files.set(name, packed(name, f.contents));
        }
        const inputs = Object.keys(got.metafile.inputs).filter((f) => !f.startsWith(`${START}:`));
        const own = inputs.filter((f) => f.endsWith('.world.json')).sort();
        if (dev && own.length) worlds = { files: own.map((f) => f.replaceAll('\\', '/')), rest: sha256(beside + inputs.filter((f) => !own.includes(f)).map((f) => stamp(path.resolve(project.root, f))).join('\n')) };
        outside = inputs
          .map((f) => path.resolve(project.root, f))
          .filter((f) => path.relative(project.root, f).startsWith('..') && existsSync(f));
        modules = modulesOf(got.metafile);
      } catch (e) {
        const failed = e as Partial<esbuild.BuildFailure>;
        if (!failed.errors) throw e;
        const missing = missingOf(failed.errors, project.root);
        if (missing) problems.push({ level: 'error', text: w.project.missingPackage(missing) });
        else for (const m of failed.errors) problems.push(problemOf(m, 'error', project.root));
        for (const m of failed.warnings ?? []) problems.push(problemOf(m, 'warning', project.root));
      }
      if (isMod && modules.length) writeModules(files, modules, project.root);
      const done = finish(files, project, w);
      return { ...done, problems: [...problems, ...done.problems], maps, outside, worlds };
    },
    close: async () => void (await made?.context.dispose()),
  };
}

/** A file, and when it was last written. */
function stamp(file: string): string {
  const s = statSync(file, { throwIfNoEntry: false });
  return `${file} ${s?.mtimeMs} ${s?.size}`;
}

/** Puts in the manifest that goes out what the mod asks of the app, and for which version of it that was written. */
function writeModules(files: Package, modules: string[], root: string): void {
  const file = files.get(MOD_FILE);
  if (!file) return;
  const text = Buffer.from(file.read()).toString('utf8');
  if ('error' in readJson(text)) return;
  const versions = modVersions(root);
  const dependencies = modules.map((module) => ({ module, version: versions(module) }));
  files.set(MOD_FILE, packed(MOD_FILE, Buffer.from(editJson(text, ['dependencies'], dependencies))));
}

/** Each module of `@zwosocial/mod` has a version of its own, which its package lists. */
function modVersions(root: string): (module: string) => string {
  let own: { version?: string; modules?: Record<string, string> } = {};
  try {
    own = JSON.parse(readFileSync(path.join(root, 'node_modules/@zwosocial/mod/package.json'), 'utf8')) as typeof own;
  } catch {
    /* Not installed: the version of what the command line carries is the first. */
  }
  return (module) => own.modules?.[module] ?? own.version ?? '1.0.0';
}
