import { expect, test } from 'bun:test';

const camera = await Bun.file('components/camera/camera-capture.tsx').text();
const liveScreen = await Bun.file('app/live/[id].tsx').text();
const stage = await Bun.file('components/live/live-stage.tsx').text();
const runner = await Bun.file('components/live/live-runner.tsx').text();
const ending = await Bun.file('components/live/end-live.ts').text();
const overlay = await Bun.file('components/live/live-overlay.tsx').text();
const tools = await Bun.file('components/live/live-tools-sheet.tsx').text();
const voice = await Bun.file('components/live/voice-room.tsx').text();
const mini = await Bun.file('components/live/mini-live.tsx').text();
const invite = await Bun.file('components/ui/live-invite.tsx').text();
const layout = await Bun.file('app/_layout.tsx').text();
const setupScreen = await Bun.file('app/live/setup.tsx').text();
const setup = await Bun.file('components/live/live-setup-form.tsx').text();
const storiesRail = await Bun.file('app/(tabs)/stories.tsx').text() + await Bun.file('components/story/story-faces.tsx').text();

test('o modo live da câmara é a preparação, sobre a lente e sem destino', () => {
  // Live is a mode of the camera, not a screen it hands off to: the same form
  // a chat or a channel uses, drawn over the viewfinder with no place set.
  expect(camera).not.toContain('live_coming_soon');
  expect(camera).toMatch(/<LiveSetupForm\s+compact\s+initialTitle=\{liveTitle\}/);
  // The camera behind the form can give its still as the live's cover (#349).
  expect(camera).toContain('snapshot={async () => {');
  expect(camera).not.toContain('/live/setup');
  expect(setupScreen).toContain('<LiveSetupForm chat={params.chat} channel={params.channel}');
});

test('a preparação deixa escolher o público e só oferece o local quando existe', () => {
  expect(setup).toContain('const hasPlace = !!chatId || !!channel;');
  for (const key of ["'contacts'", "'selected'", "'public'"]) expect(setup).toContain(key);
  expect(setup).toContain("q.set('viewers', picked.map((p) => p.id).join(','))");
  expect(setup).toContain("router.replace(`/live/new?${q.toString()}`)");
});

test('o rail lê lives autorizadas e abre o id real', () => {
  expect(storiesRail).toContain('useRunningLives');
  expect(storiesRail).toContain('refreshRunningLives');
  expect(storiesRail).toContain('router.push(`/live/${live.id}`)');
});

test('terminar uma live só sai depois da confirmação HTTP', () => {
  expect(ending).toContain('await endLive(liveId)');
  expect(ending).toContain('await refreshRunningLives()');
  expect(ending).toContain("t('live.end_failed')");
  expect(ending.indexOf('await endLive(liveId)')).toBeLessThan(ending.indexOf('closeLive()'));
});

test('a recusa de media e a reconexão ficam visíveis sem fingir que a emissão acabou', () => {
  expect(runner).toContain('cam.requestPermission()');
  expect(runner).toContain('mic.requestPermission()');
  // Heard from the start unless in a call (see `live-call`), and not seen: the
  // camera is turned on with the button (#236).
  expect(runner).toContain('microphone: grant.host && live.allowed.microphone && !isInCall(), camera: false');
  expect(stage).toContain("t('live.backgrounded')");
  expect(stage).toContain("t('live.reconnecting_short')");
});

test('sair do ecrã encolhe a live; só o X é que sai ou termina', () => {
  expect(layout).toContain('<LiveHost />');
  // Under the lock: a locked app shows nothing of itself.
  expect(layout.indexOf('<LiveHost />')).toBeLessThan(layout.indexOf('<AppLockGate />'));
  expect(liveScreen).toContain('onMinimize={back}');
  expect(liveScreen).not.toContain('BackHandler');
  expect(stage).toContain('(isHost ? endLiveAsking(active) : closeLive())');
});

test('nada na live usa cores fora do tema', () => {
  for (const file of [liveScreen, stage, overlay, tools, voice, mini, invite]) {
    expect(file).not.toMatch(/#[0-9A-Fa-f]{6}\b|#FFF\b/);
    expect(file).not.toMatch(/rgba\(255/);
  }
});
