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

## Sueca

Four people in two pairs, each across from their partner. Forty cards, with no 8s, 9s or 10s. From strongest to weakest, with what each is worth to whoever takes it: ace 11, *manilha* (the 7) 10, king 4, jack 3, queen 2, and 6, 5, 4, 3 and 2 nothing. The deck holds 120 points.

1. The first dealer is drawn at random; after that the deal always goes to the right. Ten cards each, and the last one, which is the dealer's, stays in sight: its suit is trumps.
2. Whoever sits to the dealer's right opens, and play goes round to the right. Whoever holds the suit follows it: the server takes no other card, so there is no revoke to catch.
3. The highest trump takes the trick or, with no trumps, the highest card of the suit that opened. The taker opens the next one.
4. A hand is worth one game at 61 to 90 points, two at 91 to 120, and four to a pair that takes all ten tricks. At 60 points nobody wins it, and the next hand is worth one game more.
5. The first pair to four games wins the match, or to two in a **short match** (`options.short`). The points are in sight during the hand, or only at its end (`options.points`).
6. When whoever opens holds only cards that nobody can beat, the hand ends there: the cards are shown and the tricks left are theirs.

Who sits across from whom is the order of the seats: the 1st plays with the 3rd and the 2nd with the 4th. Before the match the host changes the pairs with `PATCH /play/tables/:id {"seats"}`. When the match ends everyone stays where they played. Whoever waits takes the seats of people who left first, and then those of the pair that lost; when only one waits, one of the two leaves, drawn at random.

### The states of a match

| `phase` | What can be done | Goes to |
|---|---|---|
| `play` | Whoever's turn it is plays a card | `play`, `count`, `over` |
| `count` | Any of the four moves on to the next hand; after 15 s it does so by itself | `play`, `wait` |
| `wait` | Someone is missing. The table goes back to the waiting room with the games kept | `play` |
| `over` | Nothing: a pair has the games it needed | |

### Someone missing

Leaving the table, or 45 seconds without a sign from the app, does not lose the match: the table plays for that person until the hand ends, with the card that gives the least away. If they come back they take their cards again: while the match lasts the seat is theirs, even at a table for friends only. At the end of the hand, if they are still missing, the match waits, and goes on by itself once there are four people: with them, or with whoever sits in the empty seat, who takes on that pair's games. Changing the game or its options at that point throws the match away.

Sueca is not part of the search for strangers, which puts two people together.

### Waiting for a decision

**Time.** 30 seconds a card. After that the table plays the card that gives the least away. The third time in a row, the table starts playing for that person, as if they had left, until they tap "I'm back" or play a card.

## Kota

Two to six people, each with their own car, from childhood to the end of the road (#728). Its id is `life`. The money, zimbos, is the game's alone.

1. Everyone starts with 100 and chooses to study, which costs 150 and leads to better paid careers, or to work at once.
2. On their turn they spin a wheel from 1 to 10, drawn by the server, and the car moves that many squares. Every pay day on the way pays the salary.
3. Nobody drives past a stop: the end of studies, the wedding, the fork (family or career) and the home. There they choose.
4. Whoever is short of money gets loans of 50 from the bank. Each pay day costs a tenth of what is owed, and 50 can be paid back before spinning.
5. Whoever reaches the end waits for the others, with 50, 30 or 10 for the first three. Then the home is sold, each passenger adds 40, the debt is taken off, and the most money wins.

**Time.** 30 seconds a turn. Then the server spins and takes the safest choice. The third time in a row the person is out.

**Leaving.** The car leaves the road and the others go on. If only one person is left, they win.
