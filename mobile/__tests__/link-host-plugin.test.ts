import { expect, test } from 'bun:test';

import { anonInviteToken } from '@/data/anon-link';
import { officialHosts, parseOfficialLink } from '@/data/link-policy';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { linkHosts, PREFIXES } = require('../plugins/with-link-host');

test('the build claims the link host and its www form, the hosts the app reads', () => {
  expect(linkHosts('zwosocial.com')).toEqual(['zwosocial.com', 'www.zwosocial.com']);
  expect(linkHosts('www.zwosocial.com')).toEqual(['www.zwosocial.com']);
  const read = officialHosts({ linkHost: 'zwosocial.com' });
  for (const h of linkHosts('zwosocial.com')) expect(read).toContain(h);
});

test('every path the build claims is a link the app opens, anonymous invites included', () => {
  const hosts = officialHosts({ linkHost: 'zwosocial.com' });
  for (const prefix of PREFIXES as string[]) {
    const url = `https://zwosocial.com/${prefix}/Ab3x9K_Ab3x9K_Ab3x`;
    if (prefix === 'a') expect(anonInviteToken(url, hosts)).toBe('Ab3x9K_Ab3x9K_Ab3x');
    // What people make has names of its own shape.
    else if (prefix === 'z') expect(parseOfficialLink('https://zwosocial.com/z/ao.exemplo.corrida', hosts)).not.toBeNull();
    else expect(parseOfficialLink(url, hosts)).not.toBeNull();
  }
});
