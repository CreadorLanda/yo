import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { contrast } from '@/data/color-math';
import type { ThemePack } from '@/data/theme-model';
import { THEME_PACKS } from '@/data/theme-packs';
import { packed } from '../../src/files.ts';
import { wordsOf } from '../../src/lang.ts';
import { openProject } from '../../src/project.ts';
import { editTheme, picturesOf } from '../../src/studio/themes.ts';
import { hardToRead, hexOf, withThrough, wornBy } from '../../studio/stages/theme/worn.ts';
import { IONICONS, MATERIAL } from '../../studio/stages/theme/glyphs.ts';
import { COLOURS, SHAPES } from '../../studio/stages/theme/knobs.ts';
import { en } from '../../studio/words/en.ts';
import { pt } from '../../studio/words/pt.ts';

const MOBILE = path.join(import.meta.dir, '../../../../mobile');
const pack = (of: Partial<ThemePack>): ThemePack => ({ ...THEME_PACKS[0], chat: undefined, layout: {}, ...of });

describe('what can be changed in a theme', () => {
  /** What the app draws with, without the places where a theme is made, kept or carried, which read all of it. */
  const code = function read(dir: string): string {
    return readdirSync(dir, { withFileTypes: true })
      .filter((f) => !/^(node_modules|__tests__|i18n|assets|android|ios)$|theme-(css|sdk|packs)\.ts$|^create\.tsx$|^gallery$/.test(f.name))
      .map((f) => (f.isDirectory() ? read(path.join(dir, f.name)) : /\.tsx?$/.test(f.name) ? readFileSync(path.join(dir, f.name), 'utf8') : ''))
      .join('\n');
  };
  const all = ['app', 'components', 'hooks', 'data'].map((d) => code(path.join(MOBILE, d))).join('\n');
  const used = (key: string) => new RegExp(`(layout|metrics|getResolvedLayout\\([a-z]*\\)|colors|chat|chrome)\\??\\.${key}\\b`).test(all);

  test('the app reads each one of them', () => {
    const keys = [...SHAPES.flatMap((s) => s.knobs.map((k) => k.key)), ...COLOURS.flatMap((c) => c.colours.map((k) => k.key))];
    expect(keys.filter((k) => !used(k))).toEqual([]);
  });
  test('and each one has a name in both languages, and so has each choice', () => {
    for (const { design } of [pt, en]) {
      for (const { knobs } of SHAPES)
        for (const k of knobs) {
          expect(design.knob[k.key]).toBeTruthy();
          if (k.kind === 'pick' && k.key !== 'fontFamily')
            for (const it of k.of) expect(design.pick[`${k.key}.${it}`] ?? design.pick[it]).toBeTruthy();
        }
      for (const { colours } of COLOURS) for (const c of colours) expect(design.colour[c.key]).toBeTruthy();
    }
  });
  test('the icons are where the typefaces have them', () => {
    const at = path.join(
      path.dirname(createRequire(import.meta.url).resolve('@expo/vector-icons/package.json')),
      'build/vendor/react-native-vector-icons/glyphmaps',
    );
    for (const [name, ours] of Object.entries({ Ionicons: IONICONS, MaterialIcons: MATERIAL })) {
      const map = JSON.parse(readFileSync(path.join(at, `${name}.json`), 'utf8')) as Record<string, number>;
      for (const [icon, code] of Object.entries(ours)) expect([icon, map[icon]]).toEqual([icon, code]);
    }
  });
});

describe('what can be read', () => {
  test('the themes of the app can, but for what is only glanced at, and a colour on itself cannot', () => {
    const worn = wornBy(pack({ tokens: { light: { primary: '#0B6B4F', onPrimary: '#0E7F5E' } } }), false);
    const [hard] = hardToRead(worn).filter((h) => h.ink === 'onPrimary');
    expect(hard.ratio).toBeLessThan(1.5);
    expect(contrast(hard.better, '#0B6B4F')).toBeGreaterThanOrEqual(4.5);
  });
  test('once it is fixed nothing is left to say of it, by day or by night, on any theme of the app', () => {
    for (const p of THEME_PACKS)
      for (const dark of [false, true]) {
        const scheme = dark ? 'dark' : 'light';
        let now: ThemePack = p;
        for (let i = 0; i < 3; i++)
          for (const h of hardToRead(wornBy(now, dark)))
            now = { ...now, [h.part]: { ...now[h.part], [scheme]: { ...now[h.part]?.[scheme], [h.ink]: h.better } } };
        expect([p.id, dark, hardToRead(wornBy(now, dark)).map((h) => h.ink)]).toEqual([p.id, dark, []]);
      }
  });
  test('the style sheet of a theme lies over its colours, as in the app', () => {
    const worn = wornBy(pack({ tokens: { light: { primary: '#111111' } }, customCss: ':root { --primary: #0B6B4F; --bubble-radius: 9; }' }), false);
    expect(worn.colors.primary.toUpperCase()).toBe('#0B6B4F');
    expect(worn.layout.bubbleRadius).toBe(9);
  });
  test('a colour is written in one way, and keeps what is seen through it', () => {
    expect(hexOf('rgba(255, 255, 255, 0.5)')).toBe('#FFFFFF80');
    expect(hexOf('#abc')).toBe('#AABBCC');
    expect(withThrough('#0b6b4f', '#FFFFFF80')).toBe('#0B6B4F80');
  });
});

describe('the file of a theme', () => {
  const made: string[] = [];
  afterAll(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
  const THEME = '{\n  "format": "yo.design",\n  "theme": {\n    "tokens": { "light": { "primary": "#111111" } }\n  }\n}\n';
  const project = () => {
    const root = mkdtempSync(path.join(tmpdir(), 'zwo-theme-'));
    made.push(root);
    mkdirSync(path.join(root, 'mine/resources'), { recursive: true });
    writeFileSync(path.join(root, 'secret.json'), THEME);
    writeFileSync(path.join(root, 'mine/zwo-mod.json'), JSON.stringify({ format: 'zwo.mod', kind: 'theme' }));
    writeFileSync(path.join(root, 'mine/resources/theme.yo.json'), THEME);
    return { root, it: openProject(path.join(root, 'mine'), '/', wordsOf('en')) };
  };
  const read = (root: string, file: string) => readFileSync(path.join(root, file), 'utf8');

  test('changes only what was changed, and leaves the rest as it was written', () => {
    const { root, it } = project();
    expect(
      editTheme(it, 'resources/theme.yo.json', [
        { path: ['theme', 'tokens', 'light', 'primary'], value: '#5B3DF5' },
        { path: ['theme', 'layout', 'bubbleRadius'], value: 20 },
      ]),
    ).toBe(true);
    expect(read(root, 'mine/resources/theme.yo.json')).toBe(
      THEME.replace('#111111', '#5B3DF5')
        .replace('} }\n  }', '} },\n    "layout": {"bubbleRadius":20}\n  }')
        .replace('{"bubbleRadius":20}', '{ "bubbleRadius": 20 }'),
    );
  });
  test('nothing outside the project is written, whatever the page says', () => {
    const { root, it } = project();
    symlinkSync(path.join(root, 'secret.json'), path.join(root, 'mine/link.json'));
    const edits = [{ path: ['theme', 'tokens', 'light', 'primary'], value: '#5B3DF5' }];
    for (const file of ['../secret.json', path.join(root, 'secret.json'), 'nothing.json', 'link.json', undefined])
      expect(editTheme(it, file, edits)).toBe(false);
    expect(read(root, 'secret.json')).toBe(THEME);
    editTheme(it, 'resources/theme.yo.json', [
      { path: ['format'], value: 'x' },
      { path: ['theme', '__proto__', 'x'], value: 1 },
      { path: 'theme' },
      7,
    ]);
    expect(read(root, 'mine/resources/theme.yo.json')).toBe(THEME);
  });
  test('it can use the pictures of the package, but for those of its page', () => {
    const files = new Map(
      ['icon.png', 'shots/a.webp', 'resources/leaves.webp', 'resources/theme.yo.json'].map((f) => [f, packed(f, new Uint8Array())]),
    );
    expect(picturesOf(files, { icon: 'icon.png', screenshots: ['shots/a.webp'] })).toEqual(['resources/leaves.webp']);
  });
});
