import { afterAll, expect, mock, test } from 'bun:test';

/** The calendar link is for people to paste in other apps: it has our name on it. */

const was = process.env.EXPO_PUBLIC_API_URL;
mock.module('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} }));
const client = await import('@/data/api/client');
afterAll(() => void (process.env.EXPO_PUBLIC_API_URL = was));

test('the address of the installed builds is shown by its name, and any other as it is', () => {
  for (const [api, shown] of [
    ['https://77-216-195-14.sslip.io', 'https://api.zwosocial.com'],
    ['https://77-216-195-14.sslip.io/', 'https://api.zwosocial.com'],
    ['https://chat.example.org', 'https://chat.example.org'],
  ]) {
    process.env.EXPO_PUBLIC_API_URL = api;
    expect(client.getShownBaseUrl()).toBe(shown);
  }
});

test('the calendar link and the address given to bots use it', async () => {
  for (const file of ['data/api/calendar.ts', 'app/bots/create.tsx']) {
    const code = await Bun.file(file).text();
    expect(code).toContain('getShownBaseUrl()');
    expect(code).not.toContain('getBaseUrl()');
  }
});
