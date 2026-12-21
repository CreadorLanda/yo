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

Sending: the sticker tray → the **winks** tab (sparkles, first on the left) → **Nudge**, beside the title. It is not offered where a nudge cannot go.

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

Sending: the sticker tray → the **winks** tab → tap one. It plays for the
sender too.

## Custom emojis

Upload an image, give it a `:name:` and use it inline — done, as part of
stickers (Stickers → custom emojis).

## Display pictures

Profile pictures — done.

## Integrated games

Two truths and a lie, played in a chat. See the games docs.

## On the wire

Both are ordinary end-to-end encrypted messages. The server sees only the
message type (`nudge` or `wink`, migration 0098), which it needs for the
rules above. The body is `{"kind":"nudge"}` or `{"kind":"wink","wink":"kiss"}`
and is never readable by the server.
