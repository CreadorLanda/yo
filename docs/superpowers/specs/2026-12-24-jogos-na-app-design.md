# Games in Zwo: the version in the app

**State:** approved on 24 December 2026 · **Starts from:** `dev` at `d4c0611` · **First delivery:** [the plan](../../pt/superpowers/plans/2026-12-24-jogos-1-portas-e-tema.md) (in Portuguese)

The drawing is approved: [the sheet](../../pt/superpowers/specs/2026-12-24-jogos-na-app/mesa.webp), [the same table in the 20 themes](../../pt/superpowers/specs/2026-12-24-jogos-na-app/temas.webp) and [the prototype, which can be played on a phone](../../pt/superpowers/specs/2026-12-24-jogos-na-app/prototipo.html). This document says how it moves into the app: what changes for the people who use it, what gets built, in which order, and what is left out. Where the text and the prototype disagree, the text wins. In Portuguese: [Jogos no Zwo](../../pt/superpowers/specs/2026-12-24-jogos-na-app-design.md).

Building the first delivery corrected four points of this document. They are in their places, marked "Corrected while building".

**Changed after the first delivery, on 24 December 2026: clean, in the colours of the theme.** Seen in the app, a woven cloth and a colour for each game were too much at once. Where this document speaks of cloths with a ground, fringe and thread of their own, this holds instead:

- The list is a plain page with a tile for each game: its pieces, its name, one line. A tile where somebody waits has an edge in the theme's colour.
- The corner still hangs, is pulled and opens the list, in one plain colour, the theme's, finished by one thin line of stepped diamonds. That line is the only ornament.
- What is African is in the pieces, and they are now on the tables too, not only in the list: the soba and the palanca in chess, bottle caps in Damas, shirt buttons in 4 in a row, and flower, sun, leaf and moon in Maka.
- The board is printed in the theme's colour. The ring round whose turn it is takes that colour too. Gold is left for one shout: Maka!

"In a few lines" and "What was decided here" are enough to approve it. The rest is for whoever builds it, who has [the prototype's code](../../pt/superpowers/specs/2026-12-24-jogos-na-app/codigo/) alongside: the rules with their tests (`regras/`), the colour sums, the drawings of the cards and the pieces, the gestures (`jogo/`). It is there to be read and ported, not copied into the app.

## In a few lines

- In groups there is a corner of cloth that says GAMES. Tap it or pull it, and the list of games unfolds over the conversation. In calls, the games button now says GAMES and opens the same list.
- The tables that already exist on `dev` get the approved drawing and wear each person's theme.
- The table folds away into the corner and the game goes on. Nobody loses for going back to the conversation, answering a call or locking the phone for a moment.
- Sueca comes in, whole.
- Each table picks its house rules before it starts.
- The card game is now called Maka. "UNO" is somebody else's trademark and leaves everywhere: texts, notices, documentation and code.

It takes four deliveries, each with its own branch from `dev`, its own plan and its own PR: doors and theme, tables, Sueca, house rules.

## Why

People in a group or on a call want to play right there, with those people. `dev` already solves the hard part: tables with voice and video, rules judged on the server, games inside calls and lives. What is missing:

- the door is a controller icon among others, and whoever does not know it does not find it;
- the tables work, but do not look like Zwo yet;
- there is no Sueca;
- there is one version of the rules, and every home plays its own way;
- the card game carries the name of a brand that is not ours.

Checkers has one more reason. In Angola it is played with bottle caps, *rolhas*, and our table wants to be that one.

## What counts as good

1. From the conversation to the first card is three taps: GAMES, the game, Deal.
2. The table belongs to Zwo in any theme, light, dark, true black or Liquid, including themes people made.
3. What you hold follows your finger. When you let go, it carries on at the speed it had.
4. Someone who never played sees what they can do without reading the rules.
5. Nobody loses a match without meaning to.

**Left out:** sound, computer opponents, rankings and prizes, playing with the phone sideways, 3D pieces. Money, chips and bets do not come in.

**It would be a failure even if it worked:** the corner covering messages; a text that cannot be read in some theme; Sueca looking like a casino; having to choose between seeing the people and seeing the game; anything that looks copied from another brand.

## What exists already and stays

- `server/internal/modules/play` keeps the game, judges every move and sends each person only what they may see. The app draws, and offers the moves the view brings. This does not change.
- Tables for up to 6 people (2 to 4 play, the others watch), open to friends, by request or to everyone; invitations, favourites, reports, and the queue of strangers, with age and consent.
- One game per call or live, with the voice and video from there (`places.go`).
- Whoever gives no sign for 45 seconds gets up from the table, in calls and lives too. In the middle of a match this changes, as "Folding away, leaving, answering a call" says.
- The `/play` page, the game card sent from the attachments, and Two truths and a lie.
- The voice and video of a table of its own are not end-to-end encrypted, like group calls and unlike calls between two. The notice stays on the people sheet.

## Three ways of building it

| | How | Gained | Lost |
|---|---|---|---|
| **A. Components of the app** | Cards, pieces and faces are React Native components with `react-native-svg`. They move with Reanimated and `gesture-handler`, off the JavaScript thread. The cloth (weave, fringe, spreading ink) is drawn in SVG, on the phone and on the web. | Video inside the faces; screen reader and keyboard without doing it twice; the web comes out of the same code; the existing tables are used | More loose parts to tune on weak phones |
| **B. The whole table in Skia** | One single drawing, as in a game | The most fluid movement | Video stays outside the drawing; the screen reader needs a second, invisible table; the web would have to load Skia's engine, which it does not load today |
| **C. The prototype inside the app** | A web page in a window | The fastest to look the same | Drags on weak phones, does not get the call's video, and the theme goes in by force |

**It is A.** Faces with video are half the table, and only A treats them as part of the drawing. The movement still to be gained against B is almost all in the cloth. (Corrected while building: the cloth was going to be Skia on the phone. It is SVG on both sides, so that the hem moves in the same frame as the folds; on Android a Skia canvas has a surface of its own and can fall a frame behind in a quick pull. It is kept apart in `components/play/hem.tsx`: if the pull cannot hold its frames on a real Android, only that file is replaced.)

## The drawing

### The rule

> The ground, the faces, the text and the buttons belong to the theme. The cloth, the cards and the pieces belong to the game. The theme's thread finishes the cloth. Gold is the game calling for you.

### The theme, role by role

| At the table | Comes from | Least contrast |
|---|---|---|
| Ground | `background`; true black with the AMOLED switch; the Liquid flow, when the theme has it | text 4.5:1 |
| Faces, round buttons, chips | `surface`; glass under Liquid | text 4.5:1 |
| Sheets and menus | `surface`, opaque under Liquid too | text 4.5:1 |
| Text | `text`, `textSecondary` and the letter chosen in the theme | 4.5:1 |
| Main button, GAMES corner, GAMES button in calls, the bar that closes the list | `primary`, with `onPrimary` on it | 4.5:1 |
| Fringe of the cloth | `primary` | 1.9:1 on the ground |
| Sewn line and corners of the cloth | `primary` | 3:1 on the band |
| Back of the cards | `primary` | 3.2:1 on the paper |
| Cloth | the game's colour; in Maka, the colour of the card in play | text on the cloth 4.6:1 |
| Cards, pieces and board squares | the game, the same in every theme | numbers 4.5:1 |
| Gold `#FFB90F` with `#1B1026` letters | the game: the clock of the turn, the action button, the last card, your pair's points, the last move, the winner. Never the colour of letters on a light ground | letters 10.6:1 |

The sums:

- The theme's colour only moves in lightness, never in hue, and only as much as it takes to reach the minimum. It is needed: measured today, 11 of the 40 light and dark sides of the app's themes have main button text under 4.5:1.
- In a theme without colour, the cloth loses some strength (it keeps 82% of its chroma), so it does not shout.
- Under Liquid the cloth is thin. It lets 14% of the flow through, or 5% for cloths with dark letters, and its lightness is set against the worst colour the flow can put there. The hem is opaque.
- The sums run once per theme, on the spot. A theme made by a person has the same guarantees as the app's.
- In calls and lives, on the phone and on the web, the table follows each person's light or dark theme, like the rest of the screen. (Corrected while building: the text said the dark side, which was what the app did; `dev` has changed since.)

`tableColors()` (`mobile/data/play-theme.ts`) gains these roles and stays a pure function. `useTable()` stays the only way for a table to have a colour. The formulas are in `codigo/jogo/tema-cores.js` and `cor.js`, and what they must guarantee in `codigo/regras/tema.test.js`. Each game's own colours are at the end of this document. The "Game table colours" section of `docs/tech/design-system.md` is rewritten with this table.

This changes a decision of `dev`: today the board squares are printed in the theme's main colour. They become the game's, because with bottle caps, buttons and antelopes the board is part of the drawing, and the theme is already in everything around it.

### The doors

**Groups.** A tip of cloth hanging under the header, on the right, with the word GAMES.

- It shows where the person can call and the group accepts games. It does not show in channels or with bots. In groups, the controller icon leaves the header: one door only.
- It sits under the notices pinned at the top. It shrinks when you scroll to old messages and when the keyboard opens. It hides during a search and while messages are selected. (Corrected while building: it has one more shape. When even the shrunken corner would take room from something that is tapped, it withdraws behind the header.)
- It swings once, the first time the person opens a group after the update, to say it can be pulled. After that it never moves by itself again.
- With a table folded away, the tip wears that game's cloth and says Table. When it is your turn, it turns gold.
- For someone on a call of that conversation, the corner opens the call's games: that is where the people are.
- A tap does everything the pull does. On Android the back gesture starts on the same edge, so the corner only takes hold of downward pulls.

**The list.** One fold per game: the name, what it is, for how many people, and the game's own pieces. The order is Maka, Sueca, Chess, then Checkers and 4 in a row side by side. Two truths and a lie closes the list where it can already be played today.

- If there is already a table open in that group, the fold says who is waiting and how many are missing, and the tap sits you down.
- A game that lacks people (group members, or people on the call) is dimmed and says how many are missing. In a conversation or call between two, Sueca does not show.
- Choosing a game opens the table and sends the invitation to the conversation. It is the game card that already exists, in the new drawing. If there was a table open already, it sits you there and sends nothing.
- Whoever receives it gets one notice only, the message's. It respects whoever muted the conversation, and opens it with the invitation and the corner in sight. The games' own notice (`play.invite`), which goes out as well today, pays no attention to muting and stops at 30 people, stays for invitations to one person.
- **A table opened in a conversation belongs to that conversation.** Today the friends of whoever opened it see it too, can sit down and, if the game is one of their favourites, are told. That stops: people from outside only come in by invitation, or if whoever runs the table changes the access in the ⋮, where the first choice now says "This chat only".
- Sueca only joins the list with the third delivery. What cannot be played yet is not announced.
- It fits without scrolling from 640 points of height. Below that, or with large system type, it scrolls.

**Calls and lives.** The controller button now says GAMES, in the theme's colour, and the list rises from it. Choosing a game opens it for everyone there, as today, with no card in the conversation. With a game open the button says Table, and folding away goes back to the call with the faces large. In lives the host opens it, as today. It holds for the phone and the web: `app/call/[id].tsx`, `app/call/[id].web.tsx`, `components/live/live-stage.tsx` and `app/live/[id].web.tsx`.

**Conversations between two.** The icon stays in the header and opens the same list. With a table folded away, the icon wears the game's colour, and gold when it is your turn.

**The `/play` page.** It is still the home of games outside conversations, with favourites, friends' tables and strangers. It changes clothes, not its job.

### The table

From top to bottom:

1. The arrow to fold away, the name of the game, where the table is from (the group, or the time of the call) and the ⋮, with the rules, the invitations, the people and the access. Games for two also have resigning; Chess and Checkers, offering a draw; Chess, asking to take a move back.
2. The cloth, with the faces sitting on its edge.
3. The line of the turn: your face, a short sentence that says what you can do and, when there is one, the gold button on the right.
4. Your hand. In games for two, the captured pieces, the clocks and, in Chess, the moves to look back at.
5. The controls, within reach of the thumb.

**The controls** are microphone, camera, shouts, messages and leave. At a table with no conversation behind it, the place of messages goes to inviting. On a call, the place of messages goes to the speaker, and leaving the game is not red, so it is not taken for hanging up. Hanging up stays on the call, one tap away by folding. The padlock, or the notice that the call is not encrypted, stays next to the time. In lives, the live's controls stay where they are.

**Messages** fold the table away and open the conversation's keyboard. The prototype lets you read and write over the table; in the app that would mean repeating the conversation screen, encryption included, and is left for later.

**The faces** are the portrait or the camera, with the name, the microphone and, in card games, how many are left. The outline is the clock of the turn: a continuous line that wears away and turns red in its last fifth. A tap on your own face turns the camera on. A tap on another opens the sheet of the people at the table, as today; in calls and lives it does nothing. Whoever is only watching shows as small faces next to the ⋮.

**Sizes.** From the least of 320 × 640 points up to tablets and computers, where the table sits in the middle, 640 wide at most. Upright only, like the app.

### Folding away, leaving, answering a call

- **Folding away** (the arrow, pulling the top, or going back on the phone) keeps the seat, the clock and the voice, and gives the conversation back. The table stays in the corner. Outside that conversation, a strip at the top of the app leads back, in the place and shape of the strip of a call in progress. A table with no conversation only has the strip. There are never two: during a call, the table is inside it. With the microphone on, the corner and the strip show it.
- **Leaving** is the only way to get up. In the middle of a match, even between rounds, it asks first and says what happens: in a game for two you lose the match; in Maka the others go on without you; in Sueca the server finishes the hand for you and the table waits for someone to take your place.
- **One table at a time**, as today. Opening or joining another in the middle of a match is leaving that one, so it asks first, in the same words.

**Leaving the app** (another app, a locked screen, a weak network) is not leaving the table.

- In the middle of a match, even between rounds, the seat is kept for 3 minutes instead of 45 seconds. The face dims and says "Away". Whoever is back in time takes their place again. It holds at every table, in calls and lives too, where hanging up or leaving gets you up at once, as today. Only the queue of strangers keeps the 45 seconds.
- The clock does not stop. In Chess and Checkers the missing person's time runs. In the others, missing a turn no longer loses the game: the server plays for that person. In Maka it draws a card and passes, as today; in 4 in a row it drops a button in the free column nearest the middle; in Sueca it plays the lowest legal card.
- Whoever is at the table, connected, and misses three turns in a row is out, as in Maka today. While someone is away, misses do not count.
- The table's voice and camera stop when the app leaves the screen, so nobody is left with an open microphone in a pocket, and come back as they were. To talk with the phone put away there is the call, which carries the table inside it.
- If the app closes and comes back in time, the strip shows at once: `GET /play/home` already says which table you are at.

**Answering a call** in the middle of a match does not lose it. The table folds into the call's GAMES button, which now says Table, and opens over it. While the call lasts, voice and video are the call's, and the table's microphone and camera are off. The others read "On a call" on that person's face. On hanging up, the table goes back to the conversation's corner, with the microphone off. It is the same for a table opened during a call of another conversation.

On the server the table changes neither place nor owner: only where it is seen and where the voice goes. Whoever is on the call and not at that table can still open the call's game; whoever brought their own table only joins it by leaving theirs.

Today, closing the screen `app/play/[id].tsx` already means getting up. The presence signal and the voice come to live outside the screen. On the phone there is something to learn from: the call's already live that way. On the web there is not, because there the call belongs to its screen; the table folds away on the web too, while the page is open, and calls on the web stay as they are.

### Before and after the game

**Waiting room.** Empty chairs are seen, and a tap on one invites. Whoever opened the table has the Deal button (Start, on the boards), which lights up when there are enough people. The others read "Nelo is dealing". From the third delivery on, the house rules are there, in everyone's sight, and only whoever runs the table changes them. They are kept on that person's phone for the next table of the same game.

**The end.** The winner's portrait becomes a court card, with a sentence that says why. First Play again; then "Or change the game", with the others in a row. In Chess there is also Look back.

**Sending it to the group.** At a table opened from a conversation, the winner has a button that sends that card there. In the prototype it went by itself. In the app it takes a tap, because the message goes in the winner's name. In Sueca, the button shows for both of the pair.

### Game by game

In all of them, tapping and dragging do the same.

- **Maka.** 108 cards in four forces, each with its colour and its shape: Flower, Sun, Leaf and Moon. The cloth is dyed with the force in play from where the card fell. The arrows around the pile grow in the direction of the game. Cards that do not fit darken. How many cards each person has is seen before it is read, in the fan behind the face. The gold button changes with the occasion: Maka!, Catch, Doubt.
- **Chess.** Flat, with pieces of our own: the king is a Soba, the knight a sable antelope. Coordinates, last move, captured pieces with the difference, moves to look back at, and the choice of promotion on the board.
- **Checkers.** Bottle caps: one side plays with them face up, the other with them turned over. The king wears a crown. When capturing is compulsory, the caps that can capture are marked, and the sentence says how many are taken.
- **4 in a row.** Shirt buttons, pink with four holes against mother-of-pearl with two, which fall behind the cloth.
- **Sueca.** Cards with court figures of our own. The hem of the cloth is the score: the diamonds light up with the points of the two pairs. The trump is stamped in the middle, and "Us" and "Them" say the points and the games.

### Movement

| Spring | Stiffness | Damping | For |
|---|---|---|---|
| follow | 620 | 0.95 | what is under the finger |
| fly | 300 | 0.84 | a card or piece on its way |
| land | 420 | 0.72 | reaching the table, buttons |
| cloth | 170 | 0.90 | unfolding and folding away |

Damping is the ratio to critical. In `withSpring`, `damping = 2 × ratio × √stiffness`, with mass 1. The ink spreads in 420 ms. A move of yours happens on the screen at once; if the server refuses it, the card goes back to the hand.

With "reduce motion" on, nothing flies or unfolds: it comes and goes in 120 ms. The buzz is short on picking up and on landing, and double when your turn comes.

### Names

| Id | Portuguese | English |
|---|---|---|
| `uno` | Maka | Maka |
| `sueca` | Sueca | Sueca |
| `chess` | Xadrez | Chess |
| `checkers` | Damas | Checkers |
| `connect4` | 4 em linha | 4 in a row |

"UNO" leaves the app's texts, the phone's notices (`push_text.go`), the documentation and the CHANGELOG, where it is still under "Não lançado". "Connect 4", in the English texts, is somebody else's trademark too and leaves with it.

The id stays `uno`, and nobody sees it. It was going to change in the first delivery, while the tables existed only on `dev`, but they reached `main` with that id on 24 December. The apps released from there know no other: they are refused when they send it to a server that calls the game something else, and they fail to draw a table, or a story that shows one, under an id they do not know. Each side keeps it in a single constant (`GameMaka` on the server, `MAKA` in the app), and the cards already sent still open, as Maka. In the first delivery the app starts to ignore games it does not know, so that Sueca does not break an app that was not updated.

A test, `mobile/__tests__/names.test.ts`, looks for both names in the app, the server, the CHANGELOG and the technical documentation, and fails if they come back. It does not look at this folder: here the names stay written once, to explain why they left.

The shouts become "Aiué!", "Boa!", "Eish!", "Calma" and "Já era"; in English, "Aiué!", "Nice!", "Eish!", "Easy" and "It's over". They come first, then the emojis, then "Hello!", "Your move!", "Good game" and "Another?", which stay. The server's closed list gains the missing ones. With strangers, only what is on the list can still be said.

GAMES is written like that in both languages. All new texts go into `pt.ts` and `en.ts`.

The Ojuju letter is only for game names, shouts and scores (`@expo-google-fonts/ojuju`, weight 800, OFL licence). The rest uses the theme's letter.

### For everyone

- Nothing depends on colour alone: each of Maka's forces has its shape, the caps are told apart by their face, the buttons by their holes.
- Everything that is dragged can also be done with taps, with the keyboard on the web and with a screen reader. The cards, the squares and the pieces have names, and the turn and the others' moves are spoken.
- Touch targets of 44 points.
- At the table, system type grows up to 130%. In lists, sheets and cards it grows without limit.

## The rules

### Sueca

- Four people in two pairs; your partner sits across from you. 40 cards, from strongest to weakest: Ace, Manilha (7), King, Jack, Queen, 6, 5, 4, 3, 2. They are worth 11, 10, 4, 3 and 2; the others nothing. That makes 120 points.
- Play goes to the right. The first dealer is drawn by lot and then it rotates. The last card of the pack is the dealer's and sets the trump. Whoever is to the right of the dealer leads.
- Following suit is compulsory. The server only accepts legal cards, so there is no revoking.
- From 61 to 90 points is worth one game, from 91 to 120 two, every trick four. At 60 to 60 nobody wins, and the next hand is worth one more.
- The match goes to four games. The option Short match ends it at two. The option Points in sight, on by default, shows the count during the hand; off, only at the end.
- If whoever leads a trick only has cards the other pair can no longer beat, the cards are shown and the hand ends there.
- 30 seconds per card.
- **Pairs.** With four people there are only three ways to make two pairs. A button in the waiting room, Swap pairs, goes through them.
- **Who is missing.** After the 3 minutes, or if the person left, the server plays for them without waiting, to the end of the hand; if they are back before that, they take their cards again. At the end of the hand the table goes back to the waiting room with the result kept, and goes on when the four places are taken, by them or by someone else. So a weak network does not spoil the match for the other three.
- With people waiting, the pair that lost the match gives up its places. If only one person is waiting, one of the two leaves, by lot.
- It does not join the queue of strangers, which brings two people together.

### House rules

| Game | Option | By default | What it does |
|---|---|---|---|
| Maka | Stack | on | A +2 is answered with +2 or +4; a +4, only with +4. The count passes to the next person, and whoever does not answer draws it all. |
| Maka | Doubt | on | The +4 can be a bluff. Whoever receives it can doubt it: if whoever played it had the force in play, they draw the four and you go on; if not, you draw the four and two more. Only the first +4 of a count can be doubted. Off, the +4 can only be played by someone without the force in play. |
| Maka | Out of turn | on | Whoever has the same card, in force and value, can play it at any moment, and the game goes on from there. |
| Maka | Swap hands | off | With the 7 you swap hands with whoever you like. With the 0 they all go round, in the direction of the game. |
| Chess | Time | 10 min | 1 min; 3 min and 2 s per move; 5 min; 10 min; 15 min and 10 s per move; Free, with no clock. |
| Checkers | Capture backwards | on | The plain cap captures backwards too. Off, it only captures forwards, between two equal paths the one that takes more kings wins, and the board has its dark corner on the right. |
| Checkers | Huffing | off | Whoever could capture and did not loses that cap, if the other huffs it. |
| Checkers | Best of three | off | Whoever loses opens the next game. |
| 4 in a row | Pull | off | Instead of dropping a button, you take one of yours from the bottom row, and the column comes down. |
| 4 in a row | Best of three | on | Whoever loses opens the next game. |

In the three games for two, whoever opens the table also picks their side, or leaves it to chance, which is the default.

A round is a hand or a game; a match is what ends with a winner, and can have several rounds.

With no option, for every table:

- **Maka.** Whoever finishes a round adds up what was left in the others' hands: numbers are worth what they say, action cards 20, black ones 50. The match goes to 50 points for each person who started it.
- **Chess.** If time runs out and the other only has the king, it is a draw. You can ask to take a move back, and it only happens if the other agrees; the clocks do not go back.
- **Checkers.** It is also a draw the third time in the same position, and in an ending that can no longer be won: each side with at least one king and at most two pieces, one of them with kings only, and five moves each without a capture. The draw after 40 quiet moves stays.
- Between rounds, anyone who is playing can start the next. Whoever runs the table can change the game or the rules; the match ends there, with no winner, and the table says so first.
- In the queue of strangers the default rules hold, and there is no taking back. At a table open to everyone, the rules are those of whoever opened it, in sight before sitting down.

### What the server comes to know

1. **Options.** Each engine says which options it has, which are the defaults, and refuses what it does not know. `Start` receives them. The table keeps them in a new column and shows them to everyone, also to whoever sees it from outside. They change with `PATCH /play/tables/:id`, by whoever runs the table, between matches or between rounds, and never in the middle of a round.
2. **Match.** Points carry from round to round and go in the view. They belong to each person; in Sueca to the pair, by seat. During a match nobody joins as a player, except in Sueca, where whoever takes an empty place inherits the pair's points. The match ends when someone wins it; when there are fewer people left than the game needs, and whoever stayed wins (Sueca waits instead); or when whoever runs the table changes the game or the rules. Wins, and changing places with whoever is waiting, are counted at the end of the match.
3. **Several winners.** The end of a game brings the list of who won, and each of them adds the win.
4. **Seats.** Whoever runs the table changes the order of the seats between matches. It serves for Sueca's pairs and to choose who plays when a game for two has more people at the table.
5. **No deadline.** A turn with no clock stops being impossible.
6. **One migration**, after `0104`, in the third delivery: the column for the options, and `sueca` in the lists of `play_tables` and `play_favorites`.
7. **Who misses their turn and who is away**, as "Leaving the app" says: the `Timeout` of 4 in a row and Maka changes, and so does how long a seat is kept.
8. **Small things.** The view says which conversation the table is from, to whoever is in that conversation, so that the result can be sent. `docs/tech/api.md` and its page in Portuguese go along with every change.

## The deliveries

| | What is seen | It is done when |
|---|---|---|
| **1. Doors and theme** | The corner, the list, the GAMES button, the card in the conversation and the new names. A conversation's tables become its own. Today's tables, already with the new colours of the ground, the faces and the buttons. | The colour test passes in the 20 themes, in light, dark and true black, and in the extreme colours of Liquid. Looking for "uno" or "Connect 4" in the app, the server, the CHANGELOG and the technical documentation only finds what reads old cards and the migrations. Opening a table in a group gives one notice, respects whoever muted it and tells nobody outside. At 320 points the corner covers nothing that is tapped. On the web everything can be done with the keyboard. |
| **2. Tables** | Maka, Chess, Checkers and 4 in a row in the approved drawing, dragging, waiting room, end, folding away, answering calls, absences. The rules are today's, except what happens to whoever misses a turn. | A game survives folding away, changing conversation, a call and two minutes with the screen locked, and comes back. Each game can be played to the end with a screen reader and with reduced motion. On an entry-level Android (4 GB of memory or less, a 60 Hz screen), in production mode, 95% of frames fit in 16.7 ms and none goes over 50 ms while dragging, playing and unfolding. |
| **3. Sueca** | Sueca, the pairs, its options. | Hundreds of random hands always add up to 120. The cases of 61, 91, every trick and 60 to 60 give what the rules say. Whoever drops out halfway gets their hand back. Four people finish a match in a group and another on a call. |
| **4. House rules** | The options, the choice of side, the matches, the new draws and taking back for the other four. | The rule cases of `codigo/regras/*.test.js` pass on the server, including the position counts of Checkers and Chess. Those of the computer opponents are left out, and Chess moves stay written the way the server already writes them. Everyone sees the rules before starting. With strangers, the rules are the defaults. |

Sueca comes before the house rules because it was asked for by name and does not exist today. It is also what makes the server learn options, matches and several winners, and the others use that afterwards.

The colour test needs the colours of the app's themes, which today are in `mobile/data/theme-store.ts`, a file that opens the database and cannot be imported in a test. The first delivery moves them to a file of data only, without changing anything in them.

The module's integration tests only run with `TEST_POSTGRES_URL`. A green `make test` without it does not prove the server part of any delivery.

## What was decided here

Decisions taken while writing. Each can be contested before approving.

**Changes from the prototype**

1. Messages fold the table away, instead of opening over it.
2. The result goes to the group with a tap from whoever won, and not by itself.
3. Two truths and a lie does not show in group calls, where it is not played today.

**What people will feel**

4. In groups, the corner replaces the controller icon. In conversations between two, the icon stays.
5. A table opened in a conversation belongs to that conversation. The notice is the message's and respects whoever muted it.
6. Going back folds the table away. Only Leave gets you up, and in the middle of a match it loses it, even between games in a best of three.
7. Leaving the app halfway keeps the seat for 3 minutes, instead of 45 seconds, and the server plays for whoever is missing.
8. A table's voice stops when the app leaves the screen. A call's goes on, as today.
9. On a call, the table you bring is still the same one; only the voice changes.
10. In Sueca, whoever drops out does not spoil the match for the other three.
11. No sound in this version.

**How it is built**

12. Components of the app, instead of a game engine or a web page.
13. Four deliveries, with Sueca before the house rules.
14. The board belongs to the game and stops changing with the theme. What is around it changes.
15. "Connect 4" leaves with "UNO". The id `uno` stays, out of sight, because released apps use it.

## To be confirmed

- **How Checkers is played with bottle caps in Angola:** does the plain cap capture backwards? On which side is the dark corner? The option Capture backwards covers both cases; what is missing is which one should be the default. Until then it stays on, which is what the server already does.
- **The names.** Maka, Soba and the others were not looked up in trademark registries. It is wise to do so before reaching `main`.
- **On real phones.** Fluidity, vibration and the screen reader were only seen on a computer.

## Left to whoever builds it

How to split the files and components; the names of the colour roles in `tableColors()`; how the table unfolds over the conversation and how it lives outside the screen; where to keep the result of a match between rounds; how the server tells who is away from who let a turn go by; the exact shape of the new requests. The prototype's code can leave the repository when the fourth delivery is in. What is in `AGENTS.md` holds: colours only through roles, server modules that do not import one another, `bun`, and the pages of `docs/` and `docs/pt/` side by side. This document and its Portuguese version change together.

## Each game's colours

They are the same in every theme, before the adjustments described in "The theme, role by role".

| Cloth | Ground | Tone | Dark | Letters | Light and dark squares |
|---|---|---|---|---|---|
| Maka, in the corner and the list | `#FFB90F` | `#F0A000` | `#1B1026` | `#1B1026` | |
| Sueca | `#7A1238` | `#8B1A46` | `#5E0A29` | `#FFFCF6` | |
| Chess | `#A93F22` | `#B94D2E` | `#87290F` | `#FFFCF6` | `#FBCFA9` and `#DB6440` |
| Checkers | `#0B4F5C` | `#12707A` | `#083B45` | `#FFFCF6` | `#CDEBDD` and `#12707A` |
| 4 in a row | `#1B3FA8` | `#2950C4` | `#142F80` | `#FFFCF6` | |
| Two truths and a lie | `#067A44` | `#0E8B51` | `#045530` | `#FFFCF6` | |

Each cloth also has a second line, paler than it and at least 4.6:1. (Corrected while building: the one of Two truths and a lie, `#BDEBD3`, gave 4.1:1 on its cloth; the sums lighten it until it gets there.)

In Maka, the card and the cloth it dyes are two tones of the same colour:

| Force | Card | Cloth | Letters | On the server |
|---|---|---|---|---|
| Flower | `#FF3D73` | `#C4124A` | `#FFFCF6` | `r` |
| Sun | `#FFBE1A` | `#F0A000` | `#1B1026` | `y` |
| Leaf | `#0FAE62` | `#067A44` | `#FFFCF6` | `g` |
| Moon | `#5B3DF5` | `#3B26A6` | `#FFFCF6` | `b` |

In the prototype's code, Leaf is called `mata` and Moon is called `noite`.
