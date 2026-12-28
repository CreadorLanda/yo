# Trumuno

Street football: the finger draws the way of the ball. Sixty plays, and a duel of five shots each.

| File | What it is |
|---|---|
| `src/levels.ts` | The plays. `tests/plays.test.ts` proves that each one can be won, with its three caps |
| `src/match.ts` | The rules: ball, keeper, defenders, goats |
| `src/act.ts`, `src/rig.ts` | How everybody moves |
| `src/cast.ts` | Draws everybody: one skin over 21 bones, one call for each kind of body |
| `src/people.ts` | Opens `assets/people.bin` |
| `src/who.ts` | Who everybody is, and what they have on |
| `src/street.ts` | The street: its surfaces, the light that was worked out for it, and the colours of the theme |
| `src/world.ts` | Sky, earth, what is far away, clothes, grass and lamps |
| `src/goat.ts`, `src/props.ts` | The goat, and the tyre that hangs from the bar |
| `src/tight.ts` | Reads what `blender/tight.py` packs |
| `blender/` | Makes `assets/`: people, a kit that is simulated as cloth, the goat, and the street with its light |

## The people

Seventeen faces, all of them adults: nine men (`kiame`, `zeca`, `edson`, `beto`, `nelo`, `tito`, `dito`, `rui`, and `manel`, in goal, with a woven band round the chest) and eight women (`nayma`, `luena`, `ngueve`, `zola`, `mila`, `rosa`, `bela`, `teta`). The colours of the kit come from the theme.

Hair, hats, glasses and earrings are shapes of their own, made on one skull. `fit` in `blender/heads.py` says how they go on each face, so any face can have any of them. Hair gives way to a hat in the shader (`pressed` in `src/cast.ts`).

`src/who.ts` says who is who. Whoever shoots is the character that the person made in Zwo (`look`), in the kit of the team. Everybody else comes out of the number of the play, so that both phones of a duel see the same people. A look has a mask that is not drawn here: it would hide who it is. Something new in the lists of `sdk/world/src/look.ts` needs a shape here, and a test says so.

To make them again, with Python 3 and `bpy`, `numpy`, `scipy` and `pillow`:

```bash
git clone --depth 1 https://github.com/makehumancommunity/makehuman mh
cd games/trumuno/blender && export MH=../../../mh
for who in m f; do python kit.py cloth $who shorts; python kit.py cloth $who shirt; done
python build.py cloth ../assets
python goat.py ../assets
# The street. The light takes about ten minutes on four cores.
mkdir -p tex town
python surfaces.py tex town && cp town/*.webp ../assets
python town.py tex town 40 && python street.py town ../assets
```

## Whose work it stands on

Bodies and faces begin from the base mesh and the targets of [MakeHuman](https://github.com/makehumancommunity/makehuman), which are [CC0](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.ASSETS.md). None of its code is here. The hair, the boots, the kit, the band and the movements were made for this game.

Plaster, zinc, rust, wood, blocks, bark and earth: surfaces scanned by [Poly Haven](https://polyhaven.com), CC0: `red_plaster_weathered`, `damaged_plaster`, `corrugated_iron_03`, `worn_concrete_floor`, `rusty_painted_metal`, `weathered_planks`, `concrete_block_wall`, `bark_willow`, `dirt_floor`, `red_dirt_mud_01`. The houses, the van, the imbondeiro and its leaves, the goat and the clothes were made for this game.
