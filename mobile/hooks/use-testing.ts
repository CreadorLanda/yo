import { getBaseUrl } from '@/data/api/client';
import { getInvite, getTesting, listTesting } from '@/data/api/testing';
import { readInvitation, readTest, readTrials, type Invitation, type Trial } from '@/data/creations/testing-model';
import { useAsked } from '@/hooks/use-asked';

const read = <T>(it: T | null): T => {
  if (!it) throw new Error('unreadable');
  return it;
};

/** What this person tests, and what they were asked to. */
export const useTrials = (wanted = true) => useAsked<Trial[]>('tests', async () => readTrials(await listTesting(), getBaseUrl()), wanted);
export const useTest = (id: string, wanted = true) => useAsked<Trial>(`test ${id}`, async () => read(readTest(await getTesting(id), getBaseUrl())), wanted && !!id);
export const useInvitation = (code: string) => useAsked<Invitation>(`invite ${code}`, async () => read(readInvitation(await getInvite(code), getBaseUrl())), !!code);
