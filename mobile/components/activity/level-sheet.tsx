import { router } from 'expo-router';

import { ActionSheet, type SheetAction } from '@/components/ui/action-sheet';
import type { ActivityLevel } from '@/data/api/activity';
import { levelOf, setTopicLevel, useActivityRules } from '@/data/activity-rules';
import type { NotifTopic } from '@/data/notif-topics';
import { showToast } from '@/data/toast-store';
import { useLast } from '@/hooks/use-last';
import { t } from '@/i18n';

const LEVELS = ['all', 'quiet', 'off'] as const;
export const LEVEL_ICON = { all: 'notifications-outline', quiet: 'notifications-off-outline', off: 'ban-outline' } as const;

/** What is being decided about: one thing, or everything in a section. */
export type Choosing = { title: string; topics: readonly NotifTopic[] };

/** How much of something is received: all, only in the activity tab, or nothing. */
export function LevelSheet({
  choosing: asked,
  onClose,
  more = false,
}: {
  choosing: Choosing | null;
  onClose: () => void;
  /** Away from the screen with all of them, there is a way to it. */
  more?: boolean;
}) {
  const { rules } = useActivityRules();
  const choosing = useLast(asked);
  if (!choosing) return null;
  const free = choosing.topics.filter((x) => !x.fixed);
  const fixed = free.length === 0 ? choosing.topics[0]?.fixed : undefined;
  const levels = free.map((x) => levelOf(x, rules));
  // Several that are not the same: none of them is how things are now.
  const now = rules && levels.every((l) => l === levels[0]) ? levels[0] : undefined;

  const pick = async (key: ActivityLevel | 'screen' | 'apps') => {
    onClose();
    if (key === 'screen') return router.push('/notification-choices');
    if (key === 'apps') return router.push('/connections');
    if (key === now) return;
    try {
      await setTopicLevel(free, key);
      showToast(t(`notif_topics.done_${key}`, { topic: choosing.title }), 'success', 4200);
    } catch {
      showToast(t('notif_topics.failed'), 'error', 4200);
    }
  };

  const actions: SheetAction<ActivityLevel | 'screen' | 'apps'>[] = [
    ...(fixed
      ? []
      : LEVELS.map((level) => ({
          key: level,
          icon: LEVEL_ICON[level],
          label: t(`notif_topics.level_${level}`),
          hint: t(`notif_topics.level_${level}_hint`),
          on: now === level,
        }))),
    ...(free.some((x) => x.key === 'apps') ? [{ key: 'apps' as const, icon: 'apps-outline' as const, label: t('notif_topics.by_app') }] : []),
    ...(more ? [{ key: 'screen' as const, icon: 'options-outline' as const, label: t('notif_topics.see_all') }] : []),
  ];

  return (
    <ActionSheet
      visible={asked != null}
      title={choosing.title}
      note={fixed ? t(`notif_topics.fixed_${fixed}`) : undefined}
      actions={actions}
      onPick={(key) => void pick(key)}
      onClose={onClose}
    />
  );
}
