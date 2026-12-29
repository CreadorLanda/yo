# Tombo

A match goes from eight to one in four rounds. Eight run over the roofs of a bairro and six go on; the last four standing on the loose tin go on; two of them come out of another race; and the last one on the tin has won. Whoever is out watches it to the end. With friends, and with players of the game in the places that are left: run, jump, dive and fall. The people are kandengues, dolls of cloth, and each one is the character that somebody made in Zwo. It stands on `@zwosocial/world`. Work in progress: see [#799](https://github.com/CreadorLanda/yo/issues/799).

| | |
|---|---|
| `src/bairro.ts` | the course as numbers: what stands where, and the way of somebody who knows it |
| `src/houses.ts` | the houses, with a roof of tin that one runs over or without, the shop and the building that is never finished |
| `src/pieces.ts` | the loose sheets, the street over its bridge, the block of flats, the pitch and the masts of the final |
| `src/runner.ts` | those who run it by themselves, when there are no friends. They fall as people do |
| `src/dolls.ts`, `src/pano.ts` | the kandengues: from a character to a doll, their paint, and the prints of their cloth |
| `src/main.ts` | the match: who goes on, who is out, and who won |
| `tools/see.mjs` | a picture of what the kandengues do: `node tombo/tools/see.mjs out.png "do=run,dive,tumble"` |
| `tests/` | matches with no screen, and friends on bad networks |

The dolls are made in `blender/`, with Python 3.13 and `bpy`, `numpy`, `scipy` and `pillow`: `export.py` writes what the game brings, and `see.py` renders one of eight for the eye. Everything in them was drawn for this game.
