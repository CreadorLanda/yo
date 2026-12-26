import { getBaseUrl } from '@/data/api/client';
import { getMine, getStanding, listComputers, listMine, listNotes, listSessions } from '@/data/api/creators';
import { getStaffMe } from '@/data/api/staff';
import { isRaw } from '@/data/creations/model';
import { readComputers, readMine, readMineList, readNotes, readSessions, readStanding, type Mine } from '@/data/creations/studio-model';
import { useAsked } from '@/hooks/use-asked';

/** What developer mode asks for in more than one of its pages. */
export const useStanding = () => useAsked('creator', async () => readStanding(await getStanding()));
export const useMineList = (wanted: boolean) => useAsked('mine', async () => readMineList(await listMine(), getBaseUrl()), wanted);
export const useSessions = (wanted: boolean) => useAsked('sessions', async () => readSessions(await listSessions()), wanted);
export const useComputers = (wanted: boolean) => useAsked('computers', async () => readComputers(await listComputers()), wanted);

export const useNotes = () => useAsked('notes', async () => readNotes(await listNotes()));

export const useMade = (id: string) =>
  useAsked<Mine>(`made ${id}`, async () => {
    const mine = readMine(await getMine(id), getBaseUrl());
    if (!mine) throw new Error('unreadable');
    return mine;
  });

/** Whether this person is of the team, and may decide. */
export const useStaffAsked = (wanted = true) =>
  useAsked('staff', async () => {
    const raw = await getStaffMe();
    return { decides: isRaw(raw) && (raw.role === 'admin' || raw.role === 'owner') };
  }, wanted);

/** What somebody of the team may do. Null for everybody else, and while it is not known. */
export const useStaff = (wanted = true): { decides: boolean } | null => useStaffAsked(wanted).value;
