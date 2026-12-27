# Leba

A rally down Serra da Leba at the end of the afternoon. Five cars, 3.3 km, played with the phone on its side: a wheel (or two arrows) on the left; lever, brake and accelerator on the right. The gearbox is an automatic with P, R, N and D. Whoever hits the rock nose first stays there until they put it in R.

- `src/way.ts` is the road as numbers and `src/drive.ts` how cars go. Neither draws anything, and `tests/drive.test.ts` runs them.
- `src/air.ts` is the light and the dust in the air, the same for every material. `mountain.ts`, `car.ts` and `dust.ts` are what is seen, `sight.ts` the camera and the film, `sound.ts` the engine (made, not recorded).
- `src/page.ts` is the page: it lies down by itself where the app stands upright.

## With friends

Up to five in a room, and two make a duel (`src/friends.ts`). Each phone drives only its own car and tells the others, ten times a second and in about 45 letters, where it is and when that was; the others work out where it must be by now. The server of Zwo does nothing in a race: what is said goes from phone to phone through the room, encrypted, and it hands out each file once, to be kept for a year. `tests/friends.test.ts` measures how far a friend is seen from where they really are, over a network as slow as a phone's.

To try it alone: `node dev.mjs leba`, and open the page in two windows with `?room=1` in the address.

## The models

They come from the scripts in `blender/`, which need Python 3.13 with `bpy`, `numpy`, `scipy` and `pillow`.

| Script | Makes |
|---|---|
| `car.py`, `livery.py` | The car and its paint. Of nobody's make: drawn for this game |
| `body.py` | What the cars of the garage share |
| `street.py` | Three cars of every day: a coupe, a saloon and a small one |
| `van.py`, `jeep.py`, `trail.py`, `lux.py`, `suv.py`, `kupapata.py` | The rest of the garage: a van of four rows, a military one, an old off-roader, a long saloon, a large one of seven seats, and a kupapata |
| `cockpit.py` | The wheel, the pedals and the lever |
| `land.py` | The mountain, the road, how much sun and sky reaches each point, and where everything stands |
| `scan.py` | Rocks and plants made light enough for a phone; imbondeiros and acacias, grown here |
| `skin.py` | Ground, cliffs, asphalt, bark and the sky |
| `pack.mjs` | All of that made light, and put into `assets/` |

The other scripts write into a folder of their own; `node pack.mjs FOLDER` makes the game's files out of it. What a person downloads is about 8 MB, once, and 1 to 2 MB more for each car of the garage that they choose.

How each car goes is in `src/shape.ts`. The others on the road are always rally cars, and drive to the measure of what one has chosen.

## Credits

Scanned rocks and plants, ground, asphalt, bark and the sky: [Poly Haven](https://polyhaven.com), CC0. Models: `namaqualand_cliff_01`, `namaqualand_cliff_02`, `namaqualand_boulder_02`, `_03`, `_05`, `searsia_lucida`, `searsia_burchellii`, `wild_rooibos_bush`, `grass_medium_01`, `dry_branches_medium_01`. Surfaces: `cliff_side`, `dry_ground_rocks`, `gravelly_sand`, `sakura_bark`, `clean_asphalt`, `asphalt_02`, `aerial_asphalt_01`. Sky: `evening_road_01_puresky`.
