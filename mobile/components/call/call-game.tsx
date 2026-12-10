import { GameRoom } from '@/components/game/game-room';
import { useGameBridge } from '@/data/game-bridge';

/**
 * Verdade ou mentira over a call.
 *
 * Only a view: the call's audio runs in the root layout (see call-runner.tsx),
 * so opening or closing the sheet never touches it. The game itself is the
 * chat's: moves travel as ordinary end-to-end encrypted chat messages through
 * the bridge the open chat registered.
 */
export function CallGameSheet({
  chatId,
  visible,
  onClose,
  peerPresent,
}: {
  chatId: string;
  visible: boolean;
  onClose: () => void;
  /** Both people are in the call. When false the game pauses. */
  peerPresent: boolean;
}) {
  const bridge = useGameBridge(chatId);
  if (!bridge) return null;
  return (
    <GameRoom
      visible={visible}
      onClose={onClose}
      players={bridge.players}
      payloads={bridge.payloads}
      meId={bridge.meId}
      onSend={bridge.send}
      chat={bridge.chat}
      onSendText={bridge.sendText}
      peerPresent={peerPresent}
    />
  );
}
