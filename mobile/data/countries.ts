import { COUNTRY_TABLE } from '@/data/country-table';
import { fold } from '@/data/mentions';

export type Country = { iso: string; dial: string; pt: string; en: string; example: string };

/** Where the app is from, for a phone that does not say where it is. */
const FIRST_COUNTRY = 'AO';
/** Asked for most, shown before the whole list. */
const COMMON = ['AO', 'PT', 'BR', 'US', 'GB', 'ES', 'FR', 'DE'];
/** What people also call them. */
const ALSO: Record<string, string> = {
  AE: 'EAU UAE Dubai',
  CD: 'RDC RD Congo DRC Kinshasa Zaire',
  CG: 'Brazzaville',
  CI: "Côte d'Ivoire",
  CZ: 'República Checa Czech Republic',
  GB: 'Inglaterra Escócia Gales England Scotland Wales UK',
  MK: 'Macedonia',
  NL: 'Holanda Holland',
  SZ: 'Suazilândia Swaziland',
  US: 'EUA USA América America',
};

const COUNTRIES: readonly Country[] = COUNTRY_TABLE.map(([iso, dial, pt, en, example]) => ({ iso, dial, pt, en, example }));
const BY_ISO = new Map(COUNTRIES.map((c) => [c.iso, c]));

export function countryOf(iso: string): Country {
  return BY_ISO.get(iso) ?? BY_ISO.get(FIRST_COUNTRY)!;
}

export function countryName(c: Country, locale: string): string {
  return locale.startsWith('pt') ? c.pt : c.en;
}

/** The two letters drawn as a flag. */
export function flagOf(iso: string): string {
  return String.fromCodePoint(...[...iso].map((l) => 0x1f1e6 + l.charCodeAt(0) - 65));
}

/**
 * The country whose code these digits start with. No code starts with another,
 * so the first that fits is the one. Where several share it, `keep` stays if it
 * is one of them.
 */
export function countryOfDigits(digits: string, keep: string): Country | null {
  const own = countryOf(keep);
  if (digits.startsWith(own.dial)) return own;
  return COUNTRIES.find((c) => digits.startsWith(c.dial)) ?? null;
}

/**
 * The country to start from. In Angola many phones are set to Portugal, Brazil
 * or the United States, so there the clock is believed and not the region. An
 * Android often has the clock of West Africa, called after Lagos: with one of
 * those regions it is a phone in Angola, and `+1` there made a second account.
 */
export function guessCountry(region?: string | null, timeZone?: string | null): string {
  if (timeZone === 'Africa/Luanda') return 'AO';
  if (timeZone === 'Africa/Lagos' && (region === 'PT' || region === 'BR' || region === 'US')) return 'AO';
  return region && BY_ISO.has(region) ? region : FIRST_COUNTRY;
}

/** The one chosen, the one of this phone, and the ones most asked for. */
export function commonCountries(chosen: string, home: string): Country[] {
  return [...new Set([chosen, home, ...COMMON])].map(countryOf);
}

const plain = (s: string) => ` ${fold(s).replace(/[^a-z0-9]+/g, ' ').trim()}`;

/** All of them by name, or the ones that match a name, the two letters or a code. */
export function searchCountries(query: string, locale: string): Country[] {
  const byName = (list: readonly Country[]) =>
    list
      .map((c) => ({ c, name: plain(countryName(c, locale)) }))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .map(({ c }) => c);

  const code = query.replace(/[\s()+-]/g, '').replace(/^00/, '');
  if (/^\d+$/.test(code)) {
    // Shortest first: of what starts with 1, the United States and not Zambia.
    return byName(COUNTRIES.filter((c) => c.dial.startsWith(code))).sort((a, b) => a.dial.length - b.dial.length);
  }
  if (!query.trim()) return byName(COUNTRIES);
  const q = plain(query);
  if (q === ' ') return [];
  // The start of any word, in either language.
  const hits = byName(COUNTRIES.filter((c) => plain(`${c.iso} ${c.pt} ${c.en} ${ALSO[c.iso] ?? ''}`).includes(q)));
  const starts = (c: Country) => plain(countryName(c, locale)).startsWith(q);
  return [...hits.filter(starts), ...hits.filter((c) => !starts(c))];
}
