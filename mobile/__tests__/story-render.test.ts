import { beforeEach, expect, mock, test } from 'bun:test';

const uploads: Record<string, unknown>[] = [];
const removed: string[] = [];
const asked: Record<string, unknown>[] = [];
let answer: () => Promise<unknown> = async () => ({ available: true, effects: true });
let ends: 'done' | 'failed' = 'done';

class ApiError extends Error {
  constructor(readonly status: number) {
    super(`http ${status}`);
  }
}
mock.module('@/data/api/client', () => ({ ApiError }));
mock.module('@/i18n', () => ({ t: (key: string) => key }));
mock.module('@/data/video-upload', () => ({ prepareVideo: async (uri: string, { wear }: { wear?: { id: string } }) => ({ uri: `${uri}#light${wear ? `+${wear.id}` : ''}` }) }));
mock.module('@/data/api/media', () => ({
  uploadMedia: async (opts: Record<string, unknown>) => {
    uploads.push(opts);
    return { id: `m${uploads.length}` };
  },
  deleteMedia: async (id: string) => void removed.push(id),
}));
mock.module('@/data/api/compose', () => ({
  composeInfo: () => answer(),
  startCompose: async (req: Record<string, unknown>) => {
    asked.push(req);
    return { id: 'job', state: 'queued' };
  },
  composeStatus: async () => ({ id: 'job', state: ends, media: { id: 'made', url: '/made' } }),
}));

const { canDrawEffects, canJoinClips, canRender, renderReel, renderStory, resetCanRender } = await import('../data/story-render');

const place = { cx: 360, cy: 640, w: 720, h: 1280, rotation: 0, radius: 0, crop: { x: 0, y: 0, w: 1, h: 1 } };
const render = {
  width: 720,
  height: 1280,
  duration_ms: 9000,
  audio: 0,
  items: [place],
  effect: { layers: [], zoom: [[0, 1]] as [number, number][], focus: { x: 0.2, y: 0.4 }, dim: [[0, 0]] as [number, number][] },
  sources: [
    { uri: 'file:///clip.mp4', kind: 'video' as const, durationMs: 9000.4 },
    { uri: 'file:///line.png', kind: 'sheet' as const },
    { uri: 'file:///parts.png', kind: 'sheet' as const },
  ],
};

beforeEach(() => {
  uploads.length = removed.length = asked.length = 0;
  ends = 'done';
  resetCanRender();
});

test('o efeito vai com as suas folhas em PNG, à parte do vídeo, e tudo se apaga no fim', async () => {
  expect(await renderStory(render)).toEqual({ id: 'made', url: '/made' } as never);
  expect(uploads.map((u) => [u.uri, u.mimeType])).toEqual([
    ['file:///clip.mp4#light', 'video/mp4'],
    ['file:///line.png', 'image/png'],
    ['file:///parts.png', 'image/png'],
  ]);
  const { sources, items, effect, ...rest } = render;
  expect(asked).toEqual([{ ...rest, items: [{ ...items[0], media_id: 'm1' }], effect: { ...effect, sheets: ['m2', 'm3'] } }]);
  expect(sources).toHaveLength(3);
  expect(removed).toEqual(['m1', 'm2', 'm3']);
}, 10_000);

test('sem efeito o pedido é o de antes', async () => {
  const { effect, ...plain } = render;
  await renderStory({ ...plain, sources: render.sources.slice(0, 1) });
  expect(effect).toBeDefined();
  expect(asked[0]).not.toHaveProperty('effect');
}, 10_000);

test('uma falha diz-se por palavras e não deixa ficheiros para trás', async () => {
  ends = 'failed';
  await expect(renderStory(render)).rejects.toThrow('stories.compose_failed');
  expect(removed).toHaveLength(3);
}, 10_000);

test('os efeitos só se oferecem quando o servidor diz que os desenha', async () => {
  const ask = async (info: () => Promise<unknown>) => {
    resetCanRender();
    answer = info;
    return [await canRender(), await canDrawEffects()];
  };
  expect(await ask(async () => ({ available: true, effects: true }))).toEqual([true, true]);
  // Um servidor de antes: faz vídeos e deixaria o efeito de fora sem avisar.
  expect(await ask(async () => ({ available: true }))).toEqual([true, false]);
  expect(await ask(async () => ({ available: false, effects: true }))).toEqual([false, false]);
  expect(await ask(() => Promise.reject(new ApiError(404)))).toEqual([false, false]);
  // Sem rede não é resposta: pergunta-se outra vez.
  expect(await ask(() => Promise.reject(new Error('offline')))).toEqual([false, false]);
  answer = async () => ({ available: true, effects: true });
  expect(await canDrawEffects()).toBe(true);
});

test('com um filtro por pôr, o vídeo segue já com ele e o servidor só desenha o efeito', async () => {
  const wear = { id: 'zwo/filme', controls: [], seed: 0 };
  const [clip, ...sheets] = render.sources;
  await renderStory({ ...render, sources: [{ ...clip, wear }, ...sheets] });
  expect(uploads.map((u) => u.uri)).toEqual(['file:///clip.mp4#light+zwo/filme', 'file:///line.png', 'file:///parts.png']);
  expect(JSON.stringify(asked)).not.toContain('zwo/filme');
});

test('a reel in parts goes up part by part, in order, each with its speed and its filter, and the parts are taken away', async () => {
  const wear = { id: 'film', controls: [], seed: 0 };
  const made = await renderReel([
    { uri: 'file:///a.mp4', durationMs: 6000.6, speed: 3 },
    { uri: 'file:///b.mp4', durationMs: 2000, speed: 0.5, wear },
  ]);
  expect(made).toEqual({ id: 'made', url: '/made' } as never);
  expect(uploads.map((u) => [u.uri, u.durationMs])).toEqual([['file:///a.mp4#light', 6001], ['file:///b.mp4#light+film', 2000]]);
  expect(asked).toEqual([{ width: 720, height: 1280, clips: [{ media_id: 'm1', speed: 3 }, { media_id: 'm2', speed: 0.5 }] }]);
  expect(removed).toEqual(['m1', 'm2']);
}, 10_000);

test('a server from before the parts is not asked to join them', async () => {
  expect(await canJoinClips()).toBe(false);
  resetCanRender();
  answer = async () => ({ available: true, effects: true, clips: true });
  expect(await canJoinClips()).toBe(true);
});
