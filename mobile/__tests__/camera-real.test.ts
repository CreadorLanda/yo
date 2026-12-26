import { expect, test } from 'bun:test';

/**
 * The camera was a drawing.
 *
 * `cameraFeed` was a dark rectangle with a grain overlay and an icon in the
 * middle; pressing the shutter handed off to the system camera app. So nothing
 * you saw before pressing came from a lens, and flipping the lens did nothing
 * at all for video — launchCameraAsync was called without cameraType on that
 * path.
 */
// The camera is one capture component with a composer per thing it makes.
// `screen` is the capture half: the lens, the shutter and the permissions.
const screen = await Bun.file('components/camera/camera-capture.tsx').text();
const storyComposer = await Bun.file('components/camera/story-composer.tsx').text();
const modes = await Bun.file('data/camera-modes.ts').text();
const camera = await Bun.file('components/media/filtered-camera.tsx').text();
const chat = await Bun.file('app/chat/[id].tsx').text();
const outbox = await Bun.file('data/outbox.ts').text();
const storyStore = await Bun.file('data/story-store.ts').text();
const storyRequest = await Bun.file('data/story-request.ts').text();

test('o visor mostra a camara, nao um retangulo', () => {
  // Asserted as a property rather than as a library: the camera moved from
  // expo-camera to VisionCamera to get the live filter, and the thing that
  // must stay true is that a lens feeds the preview.
  expect(screen).toContain('<FilteredCamera');
  expect(screen).toContain('front={frontCamera}');
});

test('a captura vem da camara, nao da app do sistema', () => {
  // The library picker stays — choosing an existing photo is a real thing.
  // What must not come back is capture-by-handoff.
  expect(screen).not.toContain('ImagePicker.launchCameraAsync(');
  expect(screen).toContain('cameraRef.current');
  expect(screen).toContain('cam.takePhoto()');
  expect(screen).toContain('cam.startRecording(');
});

test('virar a lente vale tambem para video', () => {
  // One prop drives both modes, so photo and video cannot disagree the way
  // two separate call sites did — which is exactly how flipping ended up
  // working for stills and doing nothing at all for video.
  expect(screen.match(/front=\{frontCamera\}/g) ?? []).toHaveLength(1);
  expect(camera).toContain("useCameraDevice(front ? 'front' : 'back')");
});

test('o flash deixou de ser um icone que so muda de forma', () => {
  expect(screen).toContain('torch={flash}');
  expect(camera).toMatch(/torchMode[=:]/);
});

test('as duracoes dos modos sao nomeadas uma vez', () => {
  // They appeared twice each — once to cap the recording, once to drive the
  // progress ring — and two literals that must agree is one that will not.
  expect(modes).toContain('const BOOMERANG_SECONDS');
  expect(modes).toContain('const HANDSFREE_SECONDS');
  // And the screen takes them from the plan rather than restating them.
  expect(screen).toContain('plan.maxSeconds * 1000');
  expect(screen).not.toMatch(/videoMaxDuration:.*\?\s*3\s*:\s*15/);
});

test('nenhum plugin de camara fantasma na config', async () => {
  // VisionCamera 5 ships no app.plugin.js. Naming it under `plugins` makes
  // `expo config` exit non-zero, which fails the build with no useful error —
  // the permissions are declared by hand instead, checked further down.
  const app = JSON.parse(await Bun.file('app.json').text());
  const named = JSON.stringify(app.expo.plugins);
  expect(named).not.toContain('react-native-vision-camera');
  expect(named).not.toContain('expo-camera');
});

/**
 * The transition turned the whole screen, chrome and all.
 */
test('so a media roda; o cromado fica quieto', async () => {
  const viewer = await Bun.file('app/story/[id].tsx').text();
  const open = viewer.indexOf('<StoryCube');
  const close = viewer.indexOf('/>\n\n', open);
  expect(open).toBeGreaterThan(-1);
  const inside = viewer.slice(open, close);
  expect(inside).not.toContain('styles.progressRow');
  expect(inside).not.toContain('styles.header');
});

test('da para passar de story com o dedo', async () => {
  const viewer = await Bun.file('app/story/[id].tsx').text();
  expect(viewer).toContain('Gesture.Pan()');
  // The hold-to-pause must survive: a swipe that ate it would cost a feature
  // to add one.
  expect(viewer).toContain('Gesture.LongPress()');
  expect(viewer).toContain('longPress.simultaneousWithExternalGesture(swipe)');
});

/**
 * The live filtered viewfinder.
 *
 * expo-camera owns its preview surface and hands frames to nothing, so the
 * filter could only ever be baked after the fact. VisionCamera exposes the
 * frame's native buffer, which Skia can import with no copy.
 */
test('os fotogramas passam pela mesma matriz que o assar', () => {
  expect(camera).toContain('MakeImageFromNativeBuffer');
  expect(camera).toContain('ColorMatrix');
  expect(camera).toContain("from '@/data/photo-filters'");
});

test('cada fotograma e devolvido ao lote', () => {
  // Frames come from a fixed pool and buffers are reference-counted. One not
  // returned is one fewer for the next capture, and the pipeline stalls after
  // a few seconds — a leak that looks like the camera freezing.
  expect(camera).toContain('frame.dispose()');
  expect(camera).toContain('buffer.release()');
  expect(camera).toContain('previous?.dispose()');
});

test('sem filtro, o caminho dos fotogramas nem e criado', () => {
  // Not attaching the frame output was not enough: `useFrameOutput` builds a
  // worklet runtime on mount whether or not the output is used, and it sat in
  // the component that always renders — so the camera died on open with no
  // filter picked. It now lives only in the component rendered for a filter.
  const plain = camera.slice(
    camera.indexOf('function PlainCamera'),
    camera.indexOf('function FilteredPreview'),
  );
  expect(plain).toContain('outputs={[photoOutput, videoOutput]}');
  expect(plain).not.toContain('useFrameOutput(');
  const main = camera.slice(
    camera.indexOf('export const FilteredCamera'),
    camera.indexOf('function PlainCamera'),
  );
  expect(main).not.toContain('useFrameOutput(');
  expect(main).toMatch(/matrix \? \(\s*<FilteredPreview/);
  expect(camera).toContain('outputs={[photoOutput, videoOutput, frameOutput]}');
});

test('uma falha da camara nao leva o ecra consigo', () => {
  expect(camera).toContain('getDerivedStateFromError');
  expect(camera).toContain('<CameraGuard');
});

test('o zoom e um fator da lente, nao 0-1', () => {
  // VisionCamera rejects zoom outside device.minZoom..maxZoom. The composer
  // still speaks 0–1, so the camera opened at 0 and every pinch was refused.
  expect(camera).toContain('zoom: lensZoom(device, zoom)');
  expect(camera).toContain('device.minZoom');
  expect(camera).toContain('device.maxZoom');
});

test('o limite de gravacao consegue parar a gravacao', () => {
  // The recorder was state, so the cap timer held a handle from before the
  // recording started and its stopRecording saw nothing to stop.
  expect(camera).toContain('recorderRef.current = rec');
  expect(camera).not.toContain('setRecorder(');
  expect(screen).toContain('clearStopTimer()');
});

test('a pre-visualizacao nativa fica por baixo, para falhar em segurança', () => {
  // If the frame pipeline yields nothing, the unfiltered native preview shows
  // through — the failure is "not tinted", not a black rectangle.
  const cameraTag = camera.indexOf('<Camera');
  const overlay = camera.indexOf('<FilteredOverlay');
  expect(cameraTag).toBeGreaterThan(-1);
  expect(overlay).toBeGreaterThan(cameraTag);
});

test('as permissoes estao declaradas a mao, porque o pacote nao traz plugin', async () => {
  const app = JSON.parse(await Bun.file('app.json').text());
  const plist = app.expo.ios.infoPlist;
  expect(plist.NSCameraUsageDescription).toBeTruthy();
  expect(plist.NSMicrophoneUsageDescription).toBeTruthy();
  // Without these a call or a live loses its audio the moment the app is
  // backgrounded on iOS.
  expect(plist.UIBackgroundModes).toContain('audio');
  expect(app.expo.android.permissions).toContain('android.permission.CAMERA');
});

/**
 * The camera crashed on open, and the first fix was aimed at the wrong library.
 *
 * VisionCamera 5 gets its worklet runtime from
 * `react-native-vision-camera-worklets`, which bridges to
 * `react-native-worklets`. Without that package installed,
 * `VisionCameraWorkletsProxy` throws "Cannot use Frame Processors" — and it
 * throws on every render, because `useFrameOutput` is a hook and runs whether
 * or not a filter is picked. That is why the screen died on open.
 *
 * `react-native-worklets-core` is a different library with a similar name, the
 * one VisionCamera used at v3/v4. Installing it and registering its babel
 * plugin fixed nothing.
 */
test('a biblioteca de worklets do vision-camera esta instalada', async () => {
  const pkg = JSON.parse(await Bun.file('package.json').text());
  expect(pkg.dependencies['react-native-vision-camera-worklets']).toBeTruthy();
  expect(pkg.dependencies['react-native-worklets']).toBeTruthy();
});

test('a biblioteca errada nao voltou', () => {
  const pkg = require('../package.json');
  expect(pkg.dependencies['react-native-worklets-core']).toBeUndefined();
});

test('o babel nao regista um transform de worklets duplicado', () => {
  // babel-preset-expo adds react-native-worklets/plugin itself when the module
  // is present. Registering another one puts two transforms over the same
  // directives.
  //
  // Evaluated rather than read as text, so the comment in that file explaining
  // the old mistake does not fail the test that guards against it.
  const config = require('../babel.config.js')({ cache: () => {} });
  expect(config.presets).toContain('babel-preset-expo');
  const plugins = JSON.stringify(config.plugins ?? []);
  expect(plugins).not.toContain('worklets');
});

test('o preset do babel e uma dependencia declarada', async () => {
  // It resolved from a transitive install before, which works until the
  // package that pulled it in changes its own dependencies.
  const pkg = JSON.parse(await Bun.file('package.json').text());
  expect(pkg.dependencies['babel-preset-expo']).toBeTruthy();
});

test('o audio so e pedido a camara quando ha permissao', () => {
  // Configuring a video output with audio the app has no permission for makes
  // the whole session fail to configure — no preview, and on some devices it
  // takes the app with it.
  expect(camera).toContain('enableAudio: micGranted');
});

/**
 * The preview never started, and nothing on screen said why.
 *
 * VisionCamera's views are Nitro views: their props reach C++ as `jsi::Value`.
 * React Native only parses props that way when the descriptor asks for it or,
 * from 0.85, by default. VisionCamera 5.2.2 ships view code generated for 0.85
 * — a bare `react::RawPropsParser()` — so on 0.81 every prop arrived as
 * `folly::dynamic` and `PreviewView.previewOutput` threw "Cannot cast dynamic to
 * a jsi::Value type". The camera service was never even asked to open.
 *
 * Nitro 0.37's `ViewComponentDescriptor` passes `RawPropsParser(true)` below
 * 0.85. This holds the installed view code to that until React Native catches
 * up.
 */
test('a vista da camara le as props como jsi nesta versao do react native', async () => {
  const rn = JSON.parse(await Bun.file('node_modules/react-native/package.json').text());
  const [major, minor] = rn.version.split('.').map(Number);
  if (major > 0 || minor >= 85) return;

  const views = 'node_modules/react-native-vision-camera/nitrogen/generated/shared/c++/views';
  const header = await Bun.file(`${views}/HybridPreviewViewComponent.hpp`).text();
  const source = await Bun.file(`${views}/HybridPreviewViewComponent.cpp`).text();
  expect(source).not.toContain('react::RawPropsParser()');
  expect(header).toContain('nitro::ViewComponentDescriptor');
});

test('a falha da camara fica registada ate mudar a lente ou o filtro', () => {
  // The guard's "no camera" lasted one render: the device effect reported the
  // camera available again as soon as the device list refreshed, and the
  // shutter went back to asking a dead session for photos.
  expect(camera).toContain('onFail={() => setFailedKey(treeKey)}');
  expect(camera).toContain('availabilityRef.current?.(!!device && !failed)');
});

test('a permissao concedida no primeiro toque nao falha silenciosamente', () => {
  const start = screen.indexOf('const readyLens = async (');
  const end = screen.indexOf('const takePhoto = async () =>', start);
  const capture = screen.slice(start, end);
  expect(start).toBeGreaterThan(-1);
  expect(capture).toContain('let cameraGranted = hasCam');
  expect(capture).toContain('cameraGranted = await askCam()');
  expect(capture).toContain('waitForCameraHandle()');
  expect(capture).toContain("t('stories.camera_not_ready')");
  expect(capture).not.toMatch(/if \(!cam\) return;/);
});

test('a recusa da camera oferece a galeria no chat', () => {
  const start = chat.indexOf('const openCamera = async () =>');
  const end = chat.indexOf('\n  };', start) + 5;
  const capture = chat.slice(start, end);
  expect(capture).toContain('if (!perm.granted)');
  expect(capture).toContain('await pickFromLibrary()');
});

test('a captura do chat preserva o caminho de media cifrada', () => {
  const start = chat.indexOf('const addAsset = async (');
  const end = chat.indexOf('\n  };', start) + 5;
  const send = chat.slice(start, end);
  // The chat only queues it; the outbox encrypts, uploads and sends it.
  expect(send).toContain('queueMediaMessage');
  expect(outbox).toContain('uploadEncryptedMedia');
  expect(outbox).toContain('await encryptForChat(next.chatId, storedBody)');
  expect(outbox).toContain('mediaIds: [uploaded.id]');
});

test('o filtro do visor e selecionavel e nao e oferecido para video', () => {
  expect(screen).toContain("import { FILTERS, type FilterId } from '@/data/photo-filters'");
  expect(screen).toContain('<FilterChips value={filter} onChange={setFilter} />');
  // Offered only where a tap takes a still: the recorder writes the native
  // stream, which the live filter is not part of.
  expect(screen).toContain('const filterOffered = offersFilter(mode, tool, effectMs / 1000)');
  expect(screen).toContain('{filterOpen && filterOffered && !busy ?');
  // And holding to record is off while a filter is on, for the same reason.
  expect(screen).toContain("const canHold = plan.hold && filter === 'none'");
  expect(screen).not.toContain('filters_soon');
});

test('o efeito comeca com o ficheiro, vai com ele e so aparece onde o servidor o desenha', () => {
  expect(screen).toContain('const effectOffered = drawsEffects && offersEffect(mode, tool)');
  expect(screen).toContain('{effectOffered && !busy ?');
  // A lente fica no mesmo sitio da arvore com e sem efeito: nao volta a abrir.
  expect(screen).toMatch(/<EffectStage take=\{take\} clock=\{clock\}[^>]*>\s*<FilteredCamera/);
  const start = screen.indexOf('recordStart.current = Date.now();');
  expect(screen.indexOf('effectClock.value = withTiming(effectMs')).toBeGreaterThan(start);
  expect(screen).toContain('effect: take ?? undefined');
  // Meio minuto sem ninguem tocar no ecra: nao pode apagar-se.
  expect(screen).toMatch(/if \(!recording\) return;\s*void activateKeepAwakeAsync\('camera'\)/);
});

test('a story envia a audiencia escolhida ate ao pedido de publicacao', () => {
  expect(storyComposer).toContain('visibility: share.audience');
  expect(storyRequest).toContain('visibility: input.visibility');
  // O pedido sai sempre de storyRequest, nunca montado a mao na store.
  expect(storyStore).toContain('createStory(storyRequest(input, mediaUrl, musicUrl))');
});

test('a story guarda-se nos Momentos por omissao, para o maximo que a story deixa', () => {
  // Pedido de produto: ligado por omissao. Quem ve a story e o limite.
  expect(storyComposer).toContain('keepMoment: true');
  expect(storyComposer).toContain("momentAudience: 'public'");
  expect(storyComposer).toContain('momentRequest(momentReach(share.audience, share.momentAudience))');
  expect(storyRequest).toContain('moment_visibility: input.momentVisibility');
});

test('o handle nao tenta capturar sem dispositivo nativo', () => {
  expect(camera).toContain('if (!device || failed) return null;');
  expect(camera).toContain("throw new Error('camera_unavailable')");
});

test('a troca entre filtros reinicia a arvore nativa de forma independente', () => {
  expect(camera).toContain('const treeKey = `${front}:${filter}`;');
});

test('a primeira gravacao aguarda o output apos conceder microfone', () => {
  const start = screen.indexOf('const readyLens = async (');
  const end = screen.indexOf('const takePhoto = async () =>', start);
  const capture = screen.slice(start, end);
  expect(capture).toContain('microphoneGranted = await askMic()');
  expect(capture).toContain('waitForCameraHandle(handleBeforeMicRequest)');
});
