import { View } from 'react-native';

import { CreationIcon } from '@/components/gallery/creation-icon';
import { GameMark } from '@/components/play/game-art';
import { Avatar } from '@/components/ui/avatar';
import { ChannelLogo } from '@/components/ui/channel-art';
import type { NotifSource } from '@/data/api/notifications';
import { gameNameKey, readGameId } from '@/data/play-model';
import { webGameName } from '@/data/web-games/names';
import { t } from '@/i18n';

/** What to call it. Something that is gone, or that was left, has no name to show. */
export function sourceName(s: NotifSource): string {
  if (s.kind === 'game') {
    if (readGameId(s.id)) return t(gameNameKey(s.id));
    // One of a page. Without it on this phone, its id is what there is.
    const page = s.id.replace(/^web:/, '');
    return webGameName(page) ?? page;
  }
  return s.name || t(`notify_only.gone_${s.kind}`);
}

/** The photo of a person or group, the logo of a channel, or a piece of the game. */
export function SourceFace({ source, size }: { source: NotifSource; size: number }) {
  if (source.kind === 'game') {
    const game = readGameId(source.id);
    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        {game ? <GameMark game={game} size={size * 0.86} /> : <CreationIcon name={sourceName(source)} size={size * 0.86} />}
      </View>
    );
  }
  if (source.kind === 'channel') {
    return <ChannelLogo url={source.avatar} name={source.name ?? ''} handle={source.username ?? source.id} size={size} />;
  }
  return <Avatar uri={source.avatar} id={source.id} username={source.username || source.name} size={size} />;
}
