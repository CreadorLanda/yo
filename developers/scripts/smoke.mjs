/**
 * Runs in the folder of a mod that a page wrote: does everything that a person could do
 * first, on the engine of the app, and fails when the mod says that something is wrong.
 * What it asks for has to be what it uses, no less and no more.
 */
import { readFileSync } from 'node:fs';
import { group } from '@zwosocial/mod/testing';

const source = process.argv.slice(2).map((f) => readFileSync(f, 'utf8')).join('\n');
const { permissions } = JSON.parse(readFileSync('public/zwo-mod.json', 'utf8'));

/** What in a program shows that it needs each permission. */
const NEEDS = {
  'profile.basic': /\bme\?*\.name\b/,
  'chat.context': /\bmembers\b/,
  'message.send': /\.send\(|chat\.shared\(/,
  'message.selected': /actions\.add\(/,
  'message.compose': /composer\.transform\(/,
  'chat.effects': /\beffects\.|words\.on\(/,
  'app.screens': /app\.addScreen\(/,
  'storage.local': /\bstorage\.|\buseStored\(/,
  network: /mod\/net'/,
  'media.camera': /camera\.photo\(/,
  'media.mic': /mic\.record\(/,
  location: /location\.now\(/,
};
for (const [name, uses] of Object.entries(NEEDS)) {
  const [asks, needs] = [permissions.includes(name), uses.test(source)];
  if (needs && !asks) throw new Error(`The code needs "${name}", and it is not in "permissions".`);
  if (asks && !needs) throw new Error(`"${name}" is in "permissions", and nothing in the code needs it.`);
}

const commands = [...source.matchAll(/commands\.register\(\s*'([^']+)'/g)].map((m) => m[1]);
const buttons = source.match(/composer\.addButton\(/g)?.length ?? 0;
const screens = [...source.matchAll(/app\.addScreen\(\s*'([^']+)'/g)].map((m) => m[1]);
const { phones, settle } = await group('src/main.tsx', ['Yara', 'Kiala', 'Nzinga']);
const [yara, kiala] = phones;
for (const name of commands) {
  yara.command(name, '2d6');
  await settle();
}
for (let i = 0; i < buttons; i++) {
  yara.button(i);
  await settle();
}
for (const id of screens) yara.screen(id).tree();
for (const sent of yara.sent) if (sent.type) for (const p of [yara, kiala]) p.message(sent).tree();
await settle();
for (const p of phones) {
  const over = p.over();
  if (over) throw new Error(`It was stopped: ${over}`);
  if (p.logs.length) throw new Error(`On the phone of ${p.name}:\n${p.logs.join('\n')}`);
}
