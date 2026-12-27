import { getCalendars, getLocales } from 'expo-localization';

import { guessCountry } from '@/data/countries';

/** The country a number is most likely from, as far as this phone knows. */
export function homeCountry(): string {
  return guessCountry(getLocales()[0]?.regionCode, getCalendars()[0]?.timeZone);
}
