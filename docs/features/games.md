# 🃏 Table games: the rules the server plays by

The routes, the events and the table itself are in the [API](../tech/api.md#12-game-tables). This page is what each game does. The engines are in `server/internal/modules/play/engine/`: they know nothing about people's phones, the network or the database, and with the same shuffle they always give the same game.

## Burro

Fifty-two cards without jokers, two to six people. Highest to lowest: ace, king, queen, jack, 10, 9, 8, 7, 6, 5, 4, 3, 2. No card does anything special.

1. Six cards each. The host may choose from 3 to 8 before the game (`options.hand`).
2. Someone chosen at random leads the first trick, with any card. Its suit is the one to follow.
3. Everyone still in the game plays one card of that suit. Whoever has none draws until one comes. Another suit is never accepted.
4. Whoever has none and finds none left in the stock **picks up the table**: they keep what they drew and every card of the trick, which ends there. Whoever had played the highest card leads the next one.
5. The highest card takes the trick and leads the next one. The cards go to the discard.
6. When the stock runs out, the cards of past tricks are shuffled into a new one. Never those of the trick on the table. Once somebody has picked up the table, they stay out for the rest of the game.
7. Whoever runs out of cards is out, and the order they go out in is the result. The last one holding cards is the **Burro**.
8. **Dê mão**: whoever has the highest card of a trick, and it was their last one, says who leads the next, the neighbour on their left or on their right. People who are already out are skipped. It only moves the lead: play keeps going the same way round.

### The states of a game

| `phase` | Who is up may | Goes to |
|---|---|---|
| `lead` | Play any card | `follow`, `over` |
| `follow` | Play a card of the suit or, without one, draw | `follow`, `lead`, `give`, `over` |
| `give` | Give the lead to the left or to the right | `lead` |
| `over` | Nothing: one person is left with cards | |

Every move carries the turn it is for (`ply`). The same one arriving twice counts once and gets the same answer; another one for a turn that has passed gets `409 stale_move`. The table's row is locked while a move is decided, so two at the same time are decided one after the other.

A person is sent their own hand and, of the others, only how many cards they have. The stock and the discard are two numbers. What somebody drew is never said.

Picking up the table is the same move as drawing (`draw`): only by drawing does anyone find out that there was none. The event is then `take`, and `last_trick.taker` says who has the cards. When there is no stock and no past trick to come back, the view says so to whoever is up (`must_take`). With cards in the stock and none of the suit, it does not.

### Waiting for a decision

The rules do not cover these. What the server does today is provisional, kept in one place, and marked in the code.

**After picking up the table.** That whoever finds no card picks up the table is a rule; what comes next is not said, and this is what was chosen. Whoever had the highest card leads, as in any other trick. And past tricks stop coming back to the stock, because if they always did many games would never end: whoever picks up the table then holds the cards of the suit that the others lack, and the same thing happens over and over. In simulated games of two to six people, up to 3000 turns:

| Rule | Games that never end |
|---|---|
| Past tricks always come back to the stock | 2% to 49% playing at random, up to 68% always playing the highest |
| They stop coming back once somebody has picked up the table (what is built) | 0% playing at random, under 0.1% always playing the lowest, under 1% always playing the highest |
| Whoever picked up the table leads the next trick | 2% to 60% |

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

## Ludo

Two to four people, four pieces each and one die. The first to bring all of theirs to the middle wins; the others play on for their places, until one is left.

1. Someone chosen at random starts, and play goes to the left, round the board. Two people sit in opposite corners.
2. A piece only comes out with a 6, onto the square of its colour. It goes all the way round, 51 squares, turns into the stretch of its colour, where nobody else steps, and ends in the middle with the exact number.
3. Landing on a square with a piece of another colour sends it home. On the eight squares with a hut, where each colour comes out and another eight squares on, nobody is sent home and every colour fits.
4. A 6, sending someone home or bringing a piece to the middle gives another throw. The third 6 in a row is not played and loses the turn; any other number in between starts the count again.
5. **Barriers** (`options.blocks`, on): two pieces of one colour on a square close it to the others, who neither pass nor stop. Squares with a hut never close. Turned off, people pass over, and whoever lands there sends both home.
6. **Short match** (`options.short`): two pieces each.

The die is thrown at the server: the app asks and is told what fell. When only one piece can go, it goes at once; when none can, the turn passes. Pieces of mine on the same square count as one choice.

### The states of a game

| `phase` | Who is up may | Goes to |
|---|---|---|
| `roll` | Throw the die | `roll`, `move`, `over` |
| `move` | Choose one of the pieces that can go (`movable`) | `roll`, `over` |
| `over` | Nothing: one person is left playing | |

Where a piece is counts the steps from where it comes out: −1 at home, 0 on its way out, 0 to 50 on the lap, 51 to 55 on the stretch and 56 in the middle. The colour (`color`, 0 to 3) says the corner: a square of the lap is `(color × 13 + steps) % 52`. The whole board is in everyone's sight.

### Waiting for a decision

Ludo is played in many ways. These are the ones chosen, and each is in one place in the code: only a 6 brings a piece out, the third 6 loses the turn, eight squares are safe, the middle takes the exact number, and barriers close the way.

**Time.** 20 seconds to throw and 20 to choose. After that the table does both for the person: it sends someone home if it can, or else brings a piece to the middle, or else takes one out, or else moves the one furthest on. The third time in a row like that takes the person out of the game.

**Leaving.** Leaving the table, or 45 seconds without a sign from the app, is leaving the game: the pieces come off the board and the person comes last in the result. If only one is left playing, the game ends there, and the winner is whoever came in first or, if nobody did, that person.

## Kota

Two to six people, each with their own car, from childhood to the end of the road (#728). Its id is `life`. The money, zimbos, is the game's alone.

1. Everyone starts with 100 and chooses to study, which costs 150 and leads to better paid careers, or to work at once.
2. On their turn they spin a wheel from 1 to 10, drawn by the server, and the car moves that many squares. Every pay day on the way pays the salary.
3. Nobody drives past a stop: the end of studies, the wedding, the fork (family or career) and the home. There they choose.
4. Whoever is short of money gets loans of 50 from the bank. Each pay day costs a tenth of what is owed, and 50 can be paid back before spinning.
5. Whoever reaches the end waits for the others, with 50, 30 or 10 for the first three. Then the home is sold, each passenger adds 40, the debt is taken off, and the most money wins.

**Time.** 30 seconds a turn. Then the server spins and takes the safest choice. The third time in a row the person is out.

**Leaving.** The car leaves the road and the others go on. If only one person is left, they win.

## Hélio, at chess

One of the founders of Zwo, played by Stockfish. The way in is *Play one of the founders*, at the top of *Play* and when chess is chosen. He is rated "???", plays under the flag of Zwo, and answers in about a tenth of a second.

- **The server** checks the game from its start with our own rules and asks Stockfish, a program of its own (GPL-3), for the move. Install it with `apt install stockfish`; the Docker image has it. Without it Hélio is not offered. `STOCKFISH_PATH` says where it is when it is not in the usual place.
- **The phone** keeps the game: whoever leaves halfway comes back to it. There is no clock, nothing counts for the ranking, and Hélio is not an account.
- **What he says** is in `play.helio_…` and is chosen in `data/helio.ts`: he speaks of what happened (a piece, a check, the end) and, with none of that, every third move. He is the only informal voice of the app, because he is a character.

## Voice

Tables have voice and video. The games played in the messages of a chat, bowling and *Two truths*, have voice: whoever opens the game hears the others, and is heard once their microphone is on. In a call or a live, the voice that is already there is used.
