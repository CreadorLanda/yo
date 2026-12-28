import type { MessageAttachment } from '@/data/mock';

/**
 * Votes on a poll: what a press changes, what a count from the server changes,
 * and their way to it. No React Native here, and nothing that waits for a screen
 * to be drawn: the vote was read out of a state that React may not have worked
 * out yet, and then it was never sent (#814).
 */
export type Poll = Extract<MessageAttachment, { kind: 'poll' }>;

/** The poll as it is once `optionId` was pressed. */
export function pressed(poll: Poll, optionId: string): Poll {
  return {
    ...poll,
    options: poll.options.map((o) => {
      if (o.id === optionId) return { ...o, voted: !o.voted, votes: o.votes + (o.voted ? -1 : 1) };
      return !poll.multi && o.voted ? { ...o, voted: false, votes: o.votes - 1 } : o;
    }),
  };
}

/** With the counts of the server. `mine` only comes in the answer to one's own vote. */
export function tallied(poll: Poll, counts: Record<string, number>, mine?: readonly string[]): Poll {
  return {
    ...poll,
    options: poll.options.map((o) => ({ ...o, votes: counts[o.id] ?? 0, voted: mine ? mine.includes(o.id) : !!o.voted })),
  };
}

type Tally = { counts: Record<string, number>; mine: string[] };

/**
 * One vote of a poll on its way at a time. Presses that come meanwhile change what
 * goes next, so that the last one is what stays, whatever the network does.
 * `show` puts a poll on the screen, and `refused` gets the poll as it was before.
 */
export function createVoter(does: {
  send: (messageId: string, chosen: string[]) => Promise<Tally>;
  show: (messageId: string, change: (poll: Poll) => Poll) => void;
  refused: () => void;
}) {
  const going = new Map<string, { poll: Poll; before: Poll }>();
  return async (messageId: string, onScreen: Poll, optionId: string): Promise<void> => {
    const already = going.get(messageId);
    const vote = already ?? { poll: onScreen, before: onScreen };
    vote.poll = pressed(vote.poll, optionId);
    const now = vote.poll;
    does.show(messageId, () => now);
    if (already) return;
    going.set(messageId, vote);
    try {
      for (;;) {
        const sent = vote.poll;
        const tally = await does.send(messageId, sent.options.filter((o) => o.voted).map((o) => o.id));
        // This one is there, and is what to go back to if the next is refused.
        vote.before = tallied(sent, tally.counts, tally.mine);
        if (vote.poll !== sent) continue;
        does.show(messageId, (poll) => tallied(poll, tally.counts, tally.mine));
        return;
      }
    } catch {
      does.show(messageId, () => vote.before);
      does.refused();
    } finally {
      going.delete(messageId);
    }
  };
}
