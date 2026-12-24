# 🃏 Table games: the rules the server plays by

The routes, the events and the table itself are in the [API](../tech/api.md#12-game-tables). This page is what each game does. The engines are in `server/internal/modules/play/engine/`: they know nothing about people's phones, the network or the database, and with the same shuffle they always give the same game.

## Burro

Fifty-two cards without jokers, two to six people. Highest to lowest: ace, king, queen, jack, 10, 9, 8, 7, 6, 5, 4, 3, 2. No card does anything special.

1. Six cards each. The host may choose from 3 to 8 before the game (`options.hand`).
2. Someone chosen at random leads the first trick, with any card. Its suit is the one to follow.
3. Everyone still in the game plays one card of that suit. Whoever has none draws until one comes. Another suit is never accepted.
4. The highest card takes the trick and leads the next one. The cards go to the discard.
5. When the stock runs out, the cards of past tricks are shuffled into a new one. Never those of the trick on the table.
6. Whoever runs out of cards is out, and the order they go out in is the result. The last one holding cards is the **Burro**.
7. **Dê mão**: whoever takes a trick with their last card says who leads the next one, the neighbour on their left or on their right. People who are already out are skipped. It only moves the lead: play keeps going the same way round.

### The states of a game

| `phase` | Who is up may | Goes to |
|---|---|---|
| `lead` | Play any card | `follow`, `over` |
| `follow` | Play a card of the suit or, without one, draw | `follow`, `lead`, `give`, `over`, `stuck` |
| `give` | Give the lead to the left or to the right | `lead` |
| `over` | Nothing: one person is left with cards | |
| `stuck` | Nothing: there is no card of the suit left to draw | |

Every move carries the turn it is for (`ply`). The same one arriving twice counts once and gets the same answer; another one for a turn that has passed gets `409 stale_move`. The table's row is locked while a move is decided, so two at the same time are decided one after the other.

A person is sent their own hand and, of the others, only how many cards they have. The stock and the discard are two numbers. What somebody drew is never said.

### Waiting for a decision

The rules do not cover these four. What the server does today is provisional, kept in one place, and marked in the code.

**No card of the suit anywhere.** Played cards go back to the stock and people who draw keep what they draw, so all the cards of a suit can end up in the hands of people who have already played, or in the trick itself. Whoever is up then has nothing to play and nothing to draw. It is not rare: playing at random, it stops 5% of the games of two people, 29% of three, 58% of four, 83% of five and 94% of six, and careful players run into it more often still. Today the game stops there (`phase` `stuck`, `reason` `no_card`), nobody wins and nobody is the Burro.

Three ways out, with 600 simulated games for each number of people:

| Rule | Does every game end? |
|---|---|
| Pass the turn, and the stock is shuffled again only once in the game | Yes, in about 90 turns, almost always under 130 |
| Pass the turn, shuffling again whenever the stock runs out | No: 5% to 98% never end, more with more people |
| Pick up the cards on the table | No: 3% to 78% never end |

**Time.** 25 seconds a turn. After that the server plays for them: the lowest card allowed, drawing first if it has to, and the lead goes to the right in *dê mão*. The third turn in a row like that takes the person out of the game.

**Leaving.** 45 seconds without a sign from the app, or leaving the table, is leaving the game. The cards go to the discard, and the person comes last in the result. If only one person stays, the game ends and nobody is the Burro.

**Which way round.** Play goes to the right.
