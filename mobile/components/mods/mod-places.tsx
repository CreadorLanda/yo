import { Card, ListRow } from '@/components/gallery/list-row';
import { glyph } from '@/components/mods/glyph';
import { openScreenOf, useMods } from '@/data/mods/crew';
import { getLocale, t } from '@/i18n';

/** Where a mod is once it is here: its pages, and what it puts in the chats. Nothing for one that is not. */
export function ModPlaces({ id }: { id: string }) {
  const lang = getLocale() === 'pt' ? 'pt' : 'en';
  const it = useMods().find((m) => m.id === id);
  if (!it) return null;
  const { commands, buttons, actions, screens, words } = it.offers;
  if (!(commands.length || buttons.length || actions.length || screens.length || words.length)) return null;
  return (
    <Card title={t('mods.places')}>
      {screens.map((s) => (
        <ListRow key={s.id} icon={glyph(s.icon) ?? 'open-outline'} title={s.title[lang]} onPress={() => openScreenOf(id, s.id, s.title[lang])} />
      ))}
      {buttons.map((b) => (
        <ListRow key={`+${b.id}`} icon={glyph(b.icon) ?? 'add-circle-outline'} title={b.label?.[lang] ?? it.name} line={t('mods.places_plus')} />
      ))}
      {commands.map((c) => (
        <ListRow key={`/${c.id}`} icon="chatbox-ellipses-outline" title={`/${c.id}`} line={c.about?.[lang] || t('mods.places_command')} />
      ))}
      {actions.map((a) => (
        <ListRow key={`@${a.id}`} icon={glyph(a.icon) ?? 'hand-left-outline'} title={a.label[lang]} line={t('mods.places_action')} />
      ))}
      {words.map((w, i) => (
        <ListRow key={`w${i}`} icon="sparkles-outline" title={w.words.slice(0, 4).map((x) => `“${x}”`).join(', ')} line={t('mods.places_words')} />
      ))}
    </Card>
  );
}
