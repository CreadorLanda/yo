import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ForwardPicker } from '@/components/chat/forward-picker';
import { PlaySheet, TableButton } from '@/components/play/bits';
import { GameTile } from '@/components/play/game-tile';
import { Spacing } from '@/constants/theme';
import type { ChatDTO } from '@/data/api/messages';
import { chatRefuses } from '@/data/share-in';
import { t } from '@/i18n';

/** Bowling from the Games screen. A match lives in a conversation, so there is one to choose; practice is alone. */
export function BowlingSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [choosing, setChoosing] = useState(false);
  /** One sheet at a time: what comes next waits until this one has gone. */
  const [next, setNext] = useState<'match' | 'practice' | null>(null);
  const leave = (to: 'match' | 'practice') => {
    setNext(to);
    onClose();
  };
  const gone = () => {
    if (next === 'match') setChoosing(true);
    if (next === 'practice') router.push('/games/bowling');
    setNext(null);
  };
  const refuses = (chat: ChatDTO) => (chat.status === 'pending' ? t('share_in.pending') : chatRefuses(chat.privacy, ['game']) ? t('share_in.refused') : null);
  return (
    <>
      <PlaySheet visible={visible} onClose={onClose} onGone={gone}>
        <GameTile bare game="bowling" line={t('bowling.invite')} height={148} style={styles.head} />
        <View style={styles.ways}>
          <TableButton tone="main" label={t('bowling.create')} onPress={() => leave('match')} />
          <TableButton label={t('bowling.practice')} onPress={() => leave('practice')} />
        </View>
      </PlaySheet>
      <ForwardPicker
        count={choosing ? 1 : 0}
        title={t('webgames.with_whom')}
        refuses={refuses}
        empty={t('share_in.no_chats')}
        onClose={() => setChoosing(false)}
        onPick={(id) => {
          setChoosing(false);
          router.push(`/chat/${id}?game=bowling`);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({ head: { marginBottom: Spacing.lg }, ways: { gap: Spacing.md } });
