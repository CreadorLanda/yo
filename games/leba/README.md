# Leba

A rally down Serra da Leba, in Angola, at the end of the afternoon. The road and the mountain are the real ones, from the plateau to the plain: 24.7 km and 1,128 m down, in one race or only the famous bends (4 km). Played with the phone on its side: a wheel (or two arrows) on the left; lever, brake and accelerator on the right. The gearbox is an automatic with P, R, N and D. Whoever hits the rock nose first stays there until they put it in R.

- `src/way.ts` is the road as numbers and `src/drive.ts` how cars go. Neither draws anything, and `tests/drive.test.ts` runs them.
- `src/air.ts` is the light and the dust in the air, the same for every material. `mountain.ts`, `car.ts` and `dust.ts` are what is seen, `sight.ts` the camera and the film, `sound.ts` the engine (made, not recorded).
- `src/page.ts` is the page: it lies down by itself where the app stands upright.

## Small phones and large ones

`src/grade.ts` has five grades, from what a small phone bears to all that a large one can show: how many points, how smooth the edges, how large the shadows, how far and how thick what grows. A phone begins with a guess, and then the time that its pictures take decides: down as soon as it falls behind, up in the menu while there is nothing to lose. What it bore is kept for the next time. On the menu a person may choose for themselves. A small phone also brings its pictures down to half the size, for its memory. `tests/grade.test.ts` plays phones of each kind.

Of what stands along the road only what is near is in the picture at all (`Near`, in `src/mountain.ts`), because three.js asks each thing where it is, every time.

## With friends

Up to five in a room, and two make a duel (`src/friends.ts`). Each phone drives only its own car and tells the others, ten times a second and in about 45 letters, where it is and when that was; the others work out where it must be by now. The server of Zwo does nothing in a race: what is said goes from phone to phone through the room, encrypted, and it hands out each file once, to be kept for a year. `tests/friends.test.ts` measures how far a friend is seen from where they really are, over a network as slow as a phone's.

To try it alone: `node dev.mjs leba`, and open the page in two windows with `?room=1` in the address.

## The models

They come from the scripts in `blender/`, which need Python 3.13 with `bpy`, `numpy`, `scipy` and `pillow` (`real.py` also `pyarrow` and `shapely`).

| Script | Makes |
|---|---|
| `car.py`, `livery.py` | The car and its paint. Of nobody's make: drawn for this game |
| `body.py` | What the cars of the garage share |
| `brought.py` | Four cars that others drew and gave away, made into cars of this game: badges and names of makers off, our own wheels, plates, paint and driver |
| `van.py`, `jeep.py`, `lux.py`, `suv.py`, `kupapata.py` | The rest of the garage: a van of four rows, a military one, a long saloon, a large one of seven seats, and a kupapata |
| `cockpit.py` | The wheel, the pedals and the lever |
| `real.py` | Fetches the road from the open map and the heights of the land, for `land.py` |
| `land.py` | The mountain with the road laid on it, how much sun and sky reaches each point, and where everything stands |
| `scan.py` | Rocks and plants made light enough for a phone; imbondeiros and acacias, grown here |
| `skin.py` | Ground, cliffs, asphalt, bark and the sky |
| `pack.mjs` | All of that made light, and put into `assets/` |

The other scripts write into a folder of their own; `node pack.mjs FOLDER` makes the game's files out of it. What a person downloads is about 12 MB, once, and 1 to 2 MB more for each car of the garage that they choose.

How each car goes is in `src/shape.ts`. The others on the road are always rally cars, and drive to the measure of what one has chosen.

## Credits

Four cars of the garage began as models from Sketchfab, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They were changed: badges and names of makers, wheels, seats and plates were taken off or made anew, the materials are others, and there are fewer triangles. The game names each author beside the car.

| In the game | Model | By |
|---|---|---|
| Catumbela | [2014 Toyota Corolla E180 EU (with interior)](https://sketchfab.com/3d-models/36f95efb0585464cae43a25a3b3392e8) | [armoredwave](https://sketchfab.com/armoredwave) |
| Muxima | [Toyota Supra](https://sketchfab.com/3d-models/694c9f59f7494c0eae747828562a6a55) | [Blueberry12](https://sketchfab.com/Blueberry12) |
| Iona | [4x4 toyota Bj](https://sketchfab.com/3d-models/32e23077157a4cd397bc1e5338b44808) | [maxipub](https://sketchfab.com/maxipub) |
| Kandengue | [hyundai i10 (aura)](https://sketchfab.com/3d-models/064ab4fa32104628890b4b130c4db143) | [I95XP](https://sketchfab.com/I95XP) |

The road: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL, through [Overture Maps](https://overturemaps.org) (release 2026-12-16.0). The heights: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), from SRTM and other public sources. Between two measured points the land is drawn by `land.py`, and what stands on it is placed by it: the bends are where they are, each rock is not.

Scanned rocks and plants, ground, asphalt, bark and the sky: [Poly Haven](https://polyhaven.com), CC0. Models: `namaqualand_cliff_01`, `namaqualand_cliff_02`, `namaqualand_boulder_02`, `_03`, `_05`, `searsia_lucida`, `searsia_burchellii`, `wild_rooibos_bush`, `grass_medium_01`, `dry_branches_medium_01`. Surfaces: `cliff_side`, `dry_ground_rocks`, `gravelly_sand`, `sakura_bark`, `clean_asphalt`, `asphalt_02`, `aerial_asphalt_01`. Sky: `evening_road_01_puresky`.
