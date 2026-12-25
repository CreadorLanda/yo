import type { Ref } from 'react';

import type { Hello, ToGame } from '@/data/web-games/bridge';
import type { WebGame } from '@/data/web-games/model';

export type FrameHandle = { say: (m: ToGame) => void };

/** The closed page a game runs in: a web view on a phone, a frame in a browser. */
export type FrameProps = {
  ref?: Ref<FrameHandle>;
  game: WebGame;
  /** What the game is told when it says that it is there. */
  hello: () => Hello;
  /** Whatever it says after that: text, as it came. */
  onSaid: (raw: unknown) => void;
  /** `away`: its page could not be fetched. `gone`: the phone closed it. */
  onGone: (how: 'away' | 'gone') => void;
};
