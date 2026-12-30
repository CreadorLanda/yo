import { expect, test } from 'bun:test';

import { commonCountries, countryName, countryOf, countryOfDigits, flagOf, guessCountry, searchCountries } from '../data/countries';
import { COUNTRY_TABLE } from '../data/country-table';
import { hintOf, readPhone, showPhone, toE164 } from '../data/phone-number';

/** The country of a phone number: chosen from a list, never typed. */
const found = (q: string, locale = 'pt') => searchCountries(q, locale).map((c) => c.iso);

test('every country is there once, with a code, both names and a number that would be taken', () => {
  expect(COUNTRY_TABLE.length).toBe(245);
  expect(new Set(COUNTRY_TABLE.map(([iso]) => iso)).size).toBe(245);
  for (const [iso, dial, pt, en, example] of COUNTRY_TABLE) {
    expect(iso).toMatch(/^[A-Z]{2}$/);
    expect(dial).toMatch(/^[1-9]\d{0,2}$/);
    expect(pt && en).toBeTruthy();
    // Two islands have numbers of four digits, too short for the server.
    if (!['TA', 'TK'].includes(iso)) expect(toE164({ country: iso, number: example }), iso).not.toBeNull();
  }
});

test('no code starts with another, so what is typed is never read as the wrong country', () => {
  const codes = [...new Set(COUNTRY_TABLE.map(([, dial]) => dial))];
  expect(codes.filter((a) => codes.some((b) => a !== b && b.startsWith(a)))).toEqual([]);
});

test('the number goes to the server as it always went', () => {
  expect(toE164({ country: 'AO', number: '923 456 789' })).toBe('+244923456789');
  expect(toE164({ country: 'BR', number: '(11) 96123-4567' })).toBe('+5511961234567');
  // Accounts are found by the exact number, so a zero that was typed is not taken away.
  expect(toE164({ country: 'GB', number: '07400 123456' })).toBe('+4407400123456');
  expect(showPhone({ country: 'AO', number: '923 456 789 ' })).toBe('+244 923 456 789');
});

test('what is not a number yet is not sent', () => {
  for (const number of ['', '123', '9234567890123456', 'ana 923456789', '+999 123456789', '00999123456789']) {
    expect(toE164({ country: 'AO', number }), number).toBeNull();
  }
});

test('a number pasted with its code chooses the country', () => {
  expect(readPhone('+351 912 345 678', 'AO')).toEqual({ country: 'PT', number: '912 345 678' });
  expect(readPhone('00351912345678', 'AO')).toEqual({ country: 'PT', number: '912345678' });
  expect(readPhone('+44 (0)7400 123456', 'AO')).toEqual({ country: 'GB', number: '7400 123456' });
  expect(readPhone('+1 (201) 555-0123', 'AO')).toEqual({ country: 'US', number: '201) 555-0123' });
  expect(toE164(readPhone('+1 (201) 555-0123', 'AO'))).toBe('+12015550123');
});

test('typed letter by letter, the code leaves the field when it is whole', () => {
  let e = { country: 'AO', number: '' };
  const seen: string[] = [];
  for (const c of '+351912') {
    e = readPhone(e.number + c, e.country);
    seen.push(`${e.country}:${e.number}`);
  }
  expect(seen).toEqual(['AO:+', 'AO:+3', 'AO:+35', 'PT:', 'PT:9', 'PT:91', 'PT:912']);
});

test('a number with no code stays as it is written, in the country chosen', () => {
  expect(readPhone('923 456', 'AO')).toEqual({ country: 'AO', number: '923 456' });
  expect(readPhone('0923', 'AO')).toEqual({ country: 'AO', number: '0923' });
  expect(readPhone('', 'PT')).toEqual({ country: 'PT', number: '' });
});

test('countries that share a code: the one chosen stays, and the largest is taken otherwise', () => {
  expect(countryOfDigits('1506', 'CA')!.iso).toBe('CA');
  expect(countryOfDigits('1506', 'AO')!.iso).toBe('US');
  expect(['44', '7', '39', '61', '212'].map((d) => countryOfDigits(d, 'AO')!.iso)).toEqual(['GB', 'RU', 'IT', 'AU', 'MA']);
  expect(countryOfDigits('999', 'AO')).toBeNull();
});

test('where it starts: the region of the phone, except in Angola, where many are set to another', () => {
  expect(guessCountry('PT', 'Europe/Lisbon')).toBe('PT');
  expect(guessCountry('US', 'Africa/Luanda')).toBe('AO');
  // The same hour under another name, as many an Android in Angola has it.
  expect(['US', 'PT', 'BR'].map((r) => guessCountry(r, 'Africa/Lagos'))).toEqual(['AO', 'AO', 'AO']);
  expect(guessCountry('NG', 'Africa/Lagos')).toBe('NG');
  expect(guessCountry(null, null)).toBe('AO');
  expect(guessCountry('419', 'America/Lima')).toBe('AO');
});

test('the search takes names in both languages, without accents, and codes', () => {
  expect(found('mocambique')[0]).toBe('MZ');
  expect(found('Germany')).toEqual(['DE']);
  expect(found('guine bissau')).toEqual(['GW']);
  expect(found('holanda')).toEqual(['NL']);
  expect(found('eua')[0]).toBe('US');
  expect(found('ivoire')).toEqual(['CI']);
  for (const q of ['244', '+244', '00244', ' + 244 ']) expect(found(q), q).toEqual(['AO']);
  expect(found('1')).toContain('US');
  expect(found('1')).not.toContain('AO');
  expect(found('xyz')).toEqual([]);
  expect(found('Ангола')).toEqual([]);
});

test('the start of the name comes before a word in the middle of it', () => {
  const hits = found('gui');
  expect(hits.indexOf('GN')).toBeLessThan(hits.indexOf('PG'));
});

test('with nothing typed it is all of them, by name in the language of the app', () => {
  const pt = searchCountries('', 'pt').map((c) => countryName(c, 'pt'));
  expect(pt.length).toBe(245);
  expect(pt.slice(0, 3)).toEqual(['Afeganistão', 'África do Sul', 'Albânia']);
  expect(countryName(searchCountries('', 'en')[0], 'en')).toBe('Afghanistan');
});

test('the most used start with the one chosen and the one of the phone, each once', () => {
  const isos = commonCountries('MZ', 'PT').map((c) => c.iso);
  expect(isos.slice(0, 3)).toEqual(['MZ', 'PT', 'AO']);
  expect(new Set(isos).size).toBe(isos.length);
});

test('the flag, and a country that does not exist', () => {
  expect(flagOf('AO')).toBe('🇦🇴');
  expect(countryOf('??').iso).toBe('AO');
});

test('the end of a number, for whoever knows it', () => {
  expect(hintOf('+244923456789')).toBe('+244 ··· 789');
  expect(hintOf('+1923456789')).toBe('+1 ··· 789');
});
