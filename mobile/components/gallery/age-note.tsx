import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { ageDoor, yearOf } from '@/data/creations/age';
import { useDeclaredAge } from '@/data/creations/age-store';
import { askedAge } from '@/data/creations/asking';
import type { Item } from '@/data/creations/model';
import { t } from '@/i18n';

/** Whether something is for whoever is looking. The lists leave out what is not, so only a link comes to it. */
export function useHeldByAge(item: Item | null): boolean {
  const age = useDeclaredAge();
  return !!item && ageDoor(item.age, age, Date.now()) !== 'open';
}

/** In the place of a page that is for older people: that it is, what they said, and what to do if it was a mistake. */
export function AgeNote({ item }: { item: Item }) {
  const age = useDeclaredAge();
  return (
    <ThreadNote
      how="empty"
      title={t('gallery.held_title', { age: item.age })}
      body={age ? t('gallery.held_body', { name: item.name, year: yearOf(age, Date.now()) }) : t('gallery.held_unsaid', { name: item.name })}
    >
      <TableButton tone={age ? 'quiet' : 'main'} label={t(age ? 'gallery.held_change' : 'gallery.held_say')} onPress={() => void askedAge()} />
    </ThreadNote>
  );
}
