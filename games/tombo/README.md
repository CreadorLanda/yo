# Tombo

A race over the roofs of a bairro, with friends: run, jump, dive and fall. The people are kandengues, dolls of cloth, and each one is the character that somebody made in Zwo. It stands on `@zwosocial/world`. Work in progress: see [#799](https://github.com/CreadorLanda/yo/issues/799).

| | |
|---|---|
| `src/bairro.ts` | the course as numbers: what stands where, and the way of somebody who knows it |
| `src/pieces.ts` | the roofs of tin, the loose sheets, the street and the tank of water |
| `src/runner.ts` | those who run it by themselves, when there are no friends. They fall as people do |
| `src/dolls.ts`, `src/pano.ts` | the kandengues: from a character to a doll, their paint, and the prints of their cloth |
| `src/main.ts` | the round |
| `tools/see.mjs` | a picture of what the kandengues do: `node tombo/tools/see.mjs out.png "do=run,dive,tumble"` |
| `tests/` | races with no screen |

The dolls are made in `blender/`, with Python 3.13 and `bpy`, `numpy`, `scipy` and `pillow`: `export.py` writes what the game brings, and `see.py` renders one of eight for the eye. Everything in them was drawn for this game.
