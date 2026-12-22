import { expect, test } from 'bun:test';

/**
 * The release build skips a lint task that fails inside a dependency.
 *
 * `lintVitalAnalyzeRelease` failed in `livekit_react-native-webrtc` — someone
 * else's module, with nothing in this project to fix — twenty-three minutes
 * into the build. The exclusion is easy to lose in a merge, and losing it costs
 * another twenty-three minutes to rediscover.
 */
const eas = JSON.parse(await Bun.file('eas.json').text());

test('os perfis de lancamento saltam o lint que falha numa dependencia', () => {
  for (const name of ['preview', 'production']) {
    const cmd = eas.build[name]?.android?.gradleCommand ?? '';
    expect(cmd, `perfil ${name}`).toContain('-x lintVitalAnalyzeRelease');
    expect(cmd, `perfil ${name}`).toContain('-x lintVitalRelease');
  }
});

test('cada perfil compila o formato que diz compilar', () => {
  // apk instala-se directamente; aab e para a Play Store e nao se instala.
  expect(eas.build.preview.android.buildType).toBe('apk');
  expect(eas.build.preview.android.gradleCommand).toContain('assembleRelease');
  expect(eas.build.production.android.gradleCommand).toContain('bundleRelease');
});

test('os perfis de lancamento apontam para producao', () => {
  for (const name of ['preview', 'production']) {
    expect(eas.build[name].env.EXPO_PUBLIC_API_URL).toBe('https://77-216-195-14.sslip.io');
    expect(eas.build[name].env.EXPO_PUBLIC_WS_URL).toBe('wss://77-216-195-14.sslip.io');
  }
});

test('shared links use zwosocial.com, from the profile or, until the next store build, the update workflow', async () => {
  // eas.json is hashed into the native fingerprint (#705), so the host can only
  // move into the profiles together with a new store build (#703).
  const workflow = await Bun.file('../.github/workflows/eas-update.yml').text();
  for (const name of ['preview', 'production']) {
    const host = eas.build[name].env.EXPO_PUBLIC_LINK_HOST;
    if (host !== undefined) expect(host).toBe('zwosocial.com');
    else expect(workflow).toContain('EXPO_PUBLIC_LINK_HOST=zwosocial.com');
  }
});

test('cada perfil de lancamento publica no canal com o mesmo nome', () => {
  // .github/workflows/eas-update.yml vai buscar as variaveis do perfil pelo
  // nome do canal; se divergirem, a actualizacao sai com o URL errado.
  for (const name of ['preview', 'production']) {
    expect(eas.build[name].channel).toBe(name);
  }
});

test('o runtime das actualizacoes OTA segue o codigo nativo', async () => {
  // Com appVersion, JS que precisa de um modulo nativo novo chegava a binarios
  // antigos sem ele e a app fechava ao abrir. O fingerprint muda sozinho quando
  // o nativo muda, e a actualizacao espera pelo build novo.
  const app = JSON.parse(await Bun.file('app.json').text());
  expect(app.expo.runtimeVersion).toEqual({ policy: 'fingerprint' });
  expect(app.expo.updates.url).toBe(`https://u.expo.dev/${app.expo.extra.eas.projectId}`);
});
