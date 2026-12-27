# 🎮 Fun Features (MSN-style)

The two things people still remember MSN Messenger for, plus the ones that
already existed elsewhere in the app. Tracked in
[#126](https://github.com/CreadorLanda/yo/issues/126).

## Nudges

A nudge shakes the other person's screen for about half a second, with a buzz
and a short sound. It is meant to be slightly rude, so the rules are what keep
it a joke between two people:

- **One-to-one only**, in a conversation the other person has accepted. Not in
  groups, not in a message request, not in notes to self.
- **One every 15 seconds** in a conversation, and **at most 12 an hour**. The
  server enforces both (`server/internal/modules/messages/nudge.go`); the app
  also rests the button for the 15 seconds and says how long is left.
- **Can be turned off** per conversation, in the chat's advanced privacy, like
  any other message type.
- **Only fresh ones play.** A nudge that arrives more than a minute after it
  was sent (the phone was offline, say) shows in the thread and does not shake.
- **Follows the phone:** the sound respects the silent switch, and with
  reduced motion turned on the screen does not move (the buzz still comes).

In the thread a nudge is a centred line, not a bubble: "Ana nudged you!". When
the app is closed it arrives as a notification saying the same.

Sending: the face in the message field → **Stickers** → the **winks** tab (sparkles, first on the left) → **Nudge**, beside the title. It is not offered where a nudge cannot go.

## Winks

A wink is a short animation that plays over the conversation: the wink's
emoji springs up in the middle on a soft glow of its colour and throws a ring
of smaller ones outwards, then fades, about two seconds. Nothing under it
stops responding while it plays.

The set is ZwoSocial's own: kiss, hearts, big laugh, party, on fire, hello.
They are drawn with emoji and the design system's accent colours, not taken
from MSN — Microsoft's winks are its own artwork and are not shipped here.

A wink plays **when it is read**, not when it arrives: once its row is on the
reader's screen with the app in front, even if that is hours later. Several
unread winks seen at once play as one, the newest. Each plays once per device.
**Settings → Appearance → Play winks when read** turns this off; the winks
then wait in the thread.

In the thread a wink is a bubble with its tile and name and a **Play again**
button. Under reduced motion it fades in and out with nothing flying.

Sending: the face in the message field → **Stickers** → the **winks** tab → tap one. It plays for the
sender too.

### Your own winks

Anyone can make a wink (#680) from:

- **A photo**, framed, turned or written on in the sticker editor. It becomes
  a 512 × 512 WebP and springs in like the built-in winks.
- **A GIF or a moving WebP**, sent as it is: at most 6 seconds of movement,
  1024 px on its longest side and 3 MB. The phone has no encoder for moving
  pictures, so a GIF over those limits is refused with the reason.
- **A video**, cut to a stretch of at most 6 seconds and encoded down the way
  a story's video is, to at most 3 MB.

The winks tab has a **My winks** row with a **New** tile. A made wink is kept
on this phone only (up to 30 per account), not synced; a long press deletes
it. Winks already sent are not affected.

A made wink plays the same way as the others: when read, with **Play again**,
and turned off by the same setting. It plays once through and never longer
than 6 seconds, whatever its file says. Under reduced motion it shows still
and fades in and out. A video wink plays with its sound only when the phone
is known not to be on silent; otherwise, or when the phone cannot tell, it
plays muted.

**Limits.** The server allows one wink every 3 seconds and 30 an hour, per
conversation and sender (built-in or made), and refuses a wink file above
3 MiB. The receiving app never keeps or plays a file above the limit, nor one
that is not on our server.

**Reporting.** A made wink someone sent has **Report wink** in its menu. It
opens the report screen with that wink ticked as proof; the copy (where the
file is and its key) goes only if the reporter agrees, like any other proof.

## Custom emojis

Upload an image, give it a `:name:` and use it inline — done, as part of
stickers (Stickers → custom emojis).

## Display pictures

Profile pictures — done.

## Integrated games

Two truths and a lie, played in a chat. Nothing in the app offers it for now; games already in a conversation stay readable. See the games docs.

**3D bowling** (`/games/bowling`, opened from the GAMES list, a chat's details
or its invite): 2 to 6 people from the chat take turns, ten frames each, on a
clean lane in the colours of each person's theme. The ball may wear a band of
samakaka, kente or bogolan. Drag to aim, swipe up to throw, bend the swipe for
spin. The others watch each throw in 3D, and a strike is seen again in slow
motion. A match starts when its table is full
or when somebody seated presses Start; players can leave, and one who stops
playing for two minutes can be taken out. There is also practice for one, whose
score can be sent to the chat.

There is no server state. Each turn is one end-to-end encrypted `game` message
(`game: "bowling"`, the move under `match`) with the balls, the pins they
knocked down and the board before them, so a phone that has not loaded the start
can still follow (`mobile/data/bowling/match.ts`). Only the invite shows in the
thread. The lane is drawn by a Skia shader: no native module, and not available
in the browser. Its sounds are our own; they stay quiet in a call or a live,
follow the silent switch on iPhone, and on Android play at the media volume. Why it looks and plays as it does:
[the design](../superpowers/specs/2026-12-24-bowling-design.md).

## On the wire

Both are ordinary end-to-end encrypted messages. The server sees only the
message type (`nudge` or `wink`, migration 0098), which it needs for the
rules above. The body is `{"kind":"nudge"}` or `{"kind":"wink","wink":"kiss"}`
and is never readable by the server.

A made wink's body is `{"kind":"wink","custom":{"url","key","nonce","mime",
"w","h","ms","bytes","name"}}`. Its file is encrypted with a key of its own,
as a photo is, and uploaded fresh for each send: the server lets a file go
once everyone has it. The message names the file (`media_ids`) so the other
person may fetch it.
