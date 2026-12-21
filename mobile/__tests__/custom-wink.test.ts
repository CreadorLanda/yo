import { expect, test } from 'bun:test';

import {
  CUSTOM_WINK_MAX_BYTES,
  CUSTOM_WINK_MAX_MS,
  CUSTOM_WINKS_CAP,
  STILL_WINK_MS,
  WINK_COOLDOWN_MS,
  WinkPrepareError,
  addToLibrary,
  checkAnimated,
  cleanWinkName,
  customWinkBody,
  customWinkPlayMs,
  fitInBox,
  parseCustomWink,
  parseLibrary,
  readGIFInfo,
  readWebPAnimation,
  removeFromLibrary,
  videoNeedsCut,
  winkEvidenceText,
  winkFolderName,
  winkSoundOn,
  type SavedWink,
} from '@/data/custom-wink';
import { WINK_DURATION_MS, nextWinkToPlay, parseFunPayload } from '@/data/msn-fun';
import { initialRange, moveEnd, moveStart } from '@/data/story-trim';

const ref = {
  url: '/api/media/0b9d8a8e-1c2f-4a3b-9d6e-7f8a9b0c1d2e/file',
  key: 'A'.repeat(43),
  nonce: 'b'.repeat(32),
  mime: 'video/mp4',
  w: 540,
  h: 960,
  ms: 4200,
  bytes: 812_345,
  name: 'Olá',
};

test('lê uma piscadela feita pela pessoa, e só se for exatamente isso', () => {
  expect(parseCustomWink(ref)).toEqual(ref as never);
  expect(parseFunPayload(customWinkBody(ref as never))).toEqual({ kind: 'wink', custom: ref } as never);
  // Ficheiros que não são do nosso servidor, chaves com outra forma, tipos que a app não toca.
  expect(parseCustomWink({ ...ref, url: 'https://evil.example/x.mp4' })).toBeNull();
  expect(parseCustomWink({ ...ref, url: '/api/media/../../etc/file' })).toBeNull();
  expect(parseCustomWink({ ...ref, key: 'curta' })).toBeNull();
  expect(parseCustomWink({ ...ref, nonce: 'n'.repeat(33) })).toBeNull();
  expect(parseCustomWink({ ...ref, mime: 'text/html' })).toBeNull();
  // Acima dos limites não se toca, diga o ficheiro o que disser.
  expect(parseCustomWink({ ...ref, ms: CUSTOM_WINK_MAX_MS + 1 })).toBeNull();
  expect(parseCustomWink({ ...ref, bytes: CUSTOM_WINK_MAX_BYTES + 1 })).toBeNull();
  expect(parseCustomWink({ ...ref, w: 0 })).toBeNull();
  expect(parseCustomWink({ ...ref, h: 1.5 })).toBeNull();
  expect(parseCustomWink(null)).toBeNull();
  expect(parseCustomWink([ref])).toBeNull();
  // Uma piscadela embutida continua a ler-se como antes; uma estragada não é nada.
  expect(parseFunPayload('{"kind":"wink","wink":"kiss"}')).toEqual({ kind: 'wink', wink: 'kiss' });
  expect(parseFunPayload('{"kind":"wink","custom":{"url":"x"}}')).toBeNull();
});

test('o nome fica numa linha curta, sem caracteres de controlo', () => {
  expect(cleanWinkName('  olá\n\tmundo  ')).toBe('olá mundo');
  expect(cleanWinkName('x'.repeat(60))).toHaveLength(24);
  expect(cleanWinkName(42)).toBe('');
  const { name, ...rest } = ref;
  expect(name).toBe('Olá');
  expect(parseCustomWink({ ...rest, name: '   ' })).toEqual(rest as never);
});

test('quanto tempo toca, e quando tem som', () => {
  expect(STILL_WINK_MS).toBe(WINK_DURATION_MS);
  expect(customWinkPlayMs({ mime: 'image/webp', ms: 0 })).toBe(WINK_DURATION_MS);
  expect(customWinkPlayMs({ mime: 'image/jpeg', ms: 5000 })).toBe(WINK_DURATION_MS);
  expect(customWinkPlayMs({ mime: 'video/mp4', ms: 4200 })).toBe(4200);
  expect(customWinkPlayMs({ mime: 'image/gif', ms: 100 })).toBe(1200);
  expect(customWinkPlayMs({ mime: 'image/gif', ms: 60_000 })).toBe(CUSTOM_WINK_MAX_MS);
  // Som só num vídeo, e só quando se sabe que o telemóvel não está em silêncio.
  expect(winkSoundOn('video/mp4', false)).toBe(true);
  expect(winkSoundOn('video/mp4', true)).toBe(false);
  expect(winkSoundOn('video/mp4', null)).toBe(false);
  expect(winkSoundOn('image/gif', false)).toBe(false);
  expect(WINK_COOLDOWN_MS).toBe(3000);
});

test('cabe na caixa sem deformar', () => {
  expect(fitInBox(540, 960, 300)).toEqual({ width: 169, height: 300 });
  expect(fitInBox(512, 512, 300)).toEqual({ width: 300, height: 300 });
  expect(fitInBox(0, 10, 300)).toEqual({ width: 300, height: 300 });
});

/** A GIF with `frames` 1x1 frames, each `delay` hundredths of a second. */
function gif(width: number, height: number, frames: number, delay: number): Uint8Array {
  const out: number[] = [...'GIF89a'].map((c) => c.charCodeAt(0));
  out.push(width & 0xff, width >> 8, height & 0xff, height >> 8, 0x80, 0, 0);
  out.push(0, 0, 0, 255, 255, 255); // global colour table, 2 colours
  // NETSCAPE loop extension, to check that other extensions are skipped.
  out.push(0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0);
  for (let i = 0; i < frames; i++) {
    out.push(0x21, 0xf9, 4, 0, delay & 0xff, delay >> 8, 0, 0);
    out.push(0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0);
    out.push(2, 2, 0x4c, 0x01, 0);
  }
  out.push(0x3b);
  return new Uint8Array(out);
}

test('lê o tamanho e a duração de um GIF', () => {
  expect(readGIFInfo(gif(320, 240, 10, 20))).toEqual({ format: 'gif', width: 320, height: 240, frames: 10, durationMs: 2000 });
  // 0 e 1 centésimos tocam como 10, como em qualquer navegador.
  expect(readGIFInfo(gif(10, 10, 3, 0))?.durationMs).toBe(300);
  // Uma imagem só não tem duração.
  expect(readGIFInfo(gif(10, 10, 1, 50))?.durationMs).toBe(0);
  expect(readGIFInfo(new Uint8Array([1, 2, 3]))).toBeNull();
  expect(readGIFInfo(new TextEncoder().encode('GIF89a nada aqui'))).toBeNull();
});

/** An animated WebP with `frames` ANMF chunks of `ms` each. */
function animatedWebP(width: number, height: number, frames: number, ms: number): Uint8Array {
  const chunks: number[] = [];
  const u24 = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff];
  const u32 = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >>> 24) & 0xff];
  const chunk = (id: string, data: number[]) => {
    chunks.push(...[...id].map((c) => c.charCodeAt(0)), ...u32(data.length), ...data);
    if (data.length & 1) chunks.push(0);
  };
  chunk('VP8X', [0x02, 0, 0, 0, ...u24(width - 1), ...u24(height - 1)]);
  chunk('ANIM', [0, 0, 0, 0, 0, 0]);
  for (let i = 0; i < frames; i++) chunk('ANMF', [...u24(0), ...u24(0), ...u24(width - 1), ...u24(height - 1), ...u24(ms), 0, 1, 2, 3]);
  const body = [...'WEBP'].map((c) => c.charCodeAt(0)).concat(chunks);
  return new Uint8Array([...[...'RIFF'].map((c) => c.charCodeAt(0)), ...u32(body.length), ...body]);
}

test('lê uma WebP animada', () => {
  expect(readWebPAnimation(animatedWebP(400, 300, 12, 100))).toEqual({
    format: 'webp',
    width: 400,
    height: 300,
    frames: 12,
    durationMs: 1200,
  });
  expect(readWebPAnimation(gif(10, 10, 2, 10))).toBeNull();
});

test('um GIF vai tal como está, se couber', () => {
  const ok = { format: 'gif' as const, width: 480, height: 270, frames: 30, durationMs: 3000 };
  expect(checkAnimated(ok, 900_000)).toBeNull();
  expect(checkAnimated(ok, CUSTOM_WINK_MAX_BYTES + 1)).toBe('too_large');
  expect(checkAnimated({ ...ok, width: 2000 }, 900_000)).toBe('too_wide');
  expect(checkAnimated({ ...ok, durationMs: 9000 }, 900_000)).toBe('too_long');
  expect(checkAnimated(null, 10)).toBe('unreadable');
  expect(videoNeedsCut(6000)).toBe(false);
  expect(videoNeedsCut(6001)).toBe(true);
});

test('o corte de um vídeo nunca passa de seis segundos', () => {
  expect(initialRange(20_000, CUSTOM_WINK_MAX_MS)).toEqual({ startMs: 0, endMs: 6000 });
  expect(moveEnd({ startMs: 0, endMs: 6000 }, 15_000, 20_000, CUSTOM_WINK_MAX_MS)).toEqual({ startMs: 9000, endMs: 15_000 });
  expect(moveStart({ startMs: 9000, endMs: 15_000 }, 2000, 20_000, CUSTOM_WINK_MAX_MS)).toEqual({ startMs: 2000, endMs: 8000 });
  // As histórias continuam como estavam.
  expect(initialRange(400_000)).toEqual({ startMs: 0, endMs: 300_000 });
});

const saved = (id: string, over: Partial<SavedWink> = {}): SavedWink => ({
  id,
  file: `${id}.webp`,
  mime: 'image/webp',
  w: 512,
  h: 512,
  ms: 0,
  bytes: 40_000,
  createdAt: 1,
  ...over,
});

test('as piscadelas de cada conta ficam na sua pasta, a mais nova primeiro', () => {
  expect(winkFolderName('a/b c')).toBe('winks-a_b_c');
  expect(winkFolderName(null)).toBeNull();
  const list = addToLibrary(addToLibrary([], saved('a')), saved('b'));
  expect(list.map((w) => w.id)).toEqual(['b', 'a']);
  expect(removeFromLibrary(list, 'b').map((w) => w.id)).toEqual(['a']);
  const full = Array.from({ length: CUSTOM_WINKS_CAP }, (_, i) => saved(`w${i}`));
  expect(() => addToLibrary(full, saved('x'))).toThrow(WinkPrepareError);
});

test('a lista guardada lê-se de volta, e o que não tem a forma certa fica de fora', () => {
  const good = saved('a', { thumb: 'a-thumb.jpg', name: 'Festa' });
  const raw = JSON.stringify([
    good,
    { ...saved('b'), file: '../../fora.webp' },
    { ...saved('c'), mime: 'text/html' },
    { ...saved('d'), bytes: CUSTOM_WINK_MAX_BYTES + 1 },
    'lixo',
  ]);
  expect(parseLibrary(raw)).toEqual([good]);
  expect(parseLibrary('não é json')).toEqual([]);
  expect(parseLibrary(undefined)).toEqual([]);
});

test('a cópia para uma denúncia diz onde está o ficheiro e a chave', () => {
  const text = winkEvidenceText(ref as never, 'Piscadela personalizada');
  expect(text).toContain(ref.url);
  expect(text).toContain(`key=${ref.key}`);
  expect(text).toContain(`nonce=${ref.nonce}`);
  expect(text).toContain('4.2 s');
  expect(text.length).toBeLessThan(2000);
});

test('várias piscadelas à espera tocam como uma, seja qual for o tipo', () => {
  const pending = new Map<string, { custom?: unknown; wink?: string }>([
    ['10', { wink: 'kiss' }],
    ['12', { custom: ref }],
  ]);
  const { play, seen } = nextWinkToPlay(['10', '12', '13'], pending);
  expect(play).toEqual({ id: '12', wink: { custom: ref } });
  expect(seen.sort()).toEqual(['10', '12']);
});
