import { expect, test } from 'bun:test';

test('the press that asks for the microphone records locked instead of ending (#301)', async () => {
  const src = await Bun.file('app/chat/[id].tsx').text();
  const begin = src.slice(src.indexOf('const beginRecording'), src.indexOf('const lockRecording'));
  // The gesture is released before the dialog, and a granted answer goes on to record.
  expect(begin.indexOf('recActive.value = false')).toBeLessThan(begin.indexOf('requestRecordingPermissionsAsync'));
  expect(begin).not.toContain('The next press records');
  expect(begin).toContain('askedNow');
  // Only a press that asked locks; a normal hold stays a hold.
  expect(begin).toMatch(/if \(askedNow\) \{\s*recLocked\.value = true;\s*lockRecording\(\);/);
  // A refusal records nothing.
  expect(begin).toMatch(/if \(!recordPermRef\.current\) return;/);
});
