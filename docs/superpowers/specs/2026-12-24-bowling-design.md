# Bowling in Zwo

**State:** in review · **Date:** 24 December 2026 · **PR:** 722 · In Portuguese: [Bowling no Zwo](../../pt/superpowers/specs/2026-12-24-bowling-design.md)

## What it is

A lane in three dimensions inside a chat, for 2 to 6 people taking turns, and practice for one. Each turn is an encrypted message; nothing is on the server.

## How it looks

**Clean, in the colours of each person's theme.** The ground, the lane, the lights and the panel come from the theme in force, in light and in dark. There is one African touch: the band of the ball, which can be samakaka, kente or bogolan. Walls, lane and pins stay plain.

Three rooms with scenery were drawn first: cinema, neon and street. The cinema was chosen and later dropped: too much around the game, and it did not change with the theme. Do not bring scenery back around the lane.

What is seen, in order of importance:

1. the ball and the pins, the only place with shine and reflections;
2. the panel behind the pins, with ten dots that say which still stand;
3. who is playing, at the top, and the score, at the bottom. Before the first ball, how to throw takes the score's place.

## How it plays

- **Aiming and throwing:** drag the ball sideways, swipe up, bend the finger for spin.
- **Hard on purpose.** The lane is oiled, differently in each match and as the frames go by: the ball slides first and only grips at the end. A ball sent exactly straight down the middle strikes less than one time in ten in our simulations; one with a little error of the hand, more often. Simulated players, with errors of the hand that we assumed, strike with about 12% of their first balls as a novice, 19% as an average player, 36% as a good one and 42% as an expert. It has yet to be seen with people.
- **The camera** follows the ball, slows down at the blow, and a strike, or nine pins at once, is seen again in slow motion. A tap skips.
- **Less motion:** with the phone's setting on, the camera stays put and nothing shakes or repeats.

## What is underneath

| Part | Where |
|---|---|
| Physics at 600 steps a second, of which 120 frames are kept. The last decimal may differ between phones, so the pins that fell travel in the message | `mobile/data/bowling/physics.ts` |
| The film: slowing down, saying what fell, the replay | `mobile/data/bowling/playback.ts` |
| The camera, and what the shader is told | `mobile/data/bowling/scene.ts` |
| The drawing, one single shader | `mobile/data/bowling/lane-sksl.ts` |
| The colours, taken from the theme | `mobile/data/bowling/paint.ts` |
| The sounds, synthesised from the collisions of the physics. On iPhone they follow the silent switch; on Android they play at the media volume, as games do there | `mobile/data/bowling/sounds.ts` |

The phone draws the lane at 2 pixels a point and goes down to 1.5 or 1.1 if frames take longer than 24 ms. The sums of a throw are done in slices, so that the screen does not stop.

## What is left out

- Playing over a call or a live: the GAMES list only offers it in chats.
- The browser, which shows a notice.
- Brands, names or scenery of other games.

## Yet to be proven

Smoothness on a weak Android, the sounds heard by somebody on a phone, the feel of the swipe, the difficulty with real people, and a match between two devices.
