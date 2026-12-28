# Trumuno

Street football: the finger draws the way of the ball. Sixty plays, and a duel of five shots each.

| File | What it is |
|---|---|
| `src/levels.ts` | The plays. `tests/plays.test.ts` proves that each one can be won, with its three caps |
| `src/match.ts` | The rules: ball, keeper, defenders, goats |
| `src/act.ts`, `src/rig.ts` | How everybody moves |
| `src/cast.ts` | Draws everybody: one skin over 21 bones, one call for each kind of body |
| `src/people.ts` | Opens `assets/people.bin` |
| `blender/` | Makes `assets/`: bodies, faces, hair, and a kit that is simulated as cloth |

## The people

Ten people, all adults: `kiame`, `zeca`, `nayma`, `edson` (ours), `beto`, `luena`, `nelo`, `tito`, `dito` (the others) and `manel`, in goal, with a woven band round the chest. Their colours come from the theme.

To make them again, with Python 3 and `bpy`, `numpy`, `scipy` and `pillow`:

```bash
git clone --depth 1 https://github.com/makehumancommunity/makehuman mh
cd games/trumuno/blender && export MH=../../../mh
for who in m f; do python kit.py cloth $who shorts; python kit.py cloth $who shirt; done
python build.py cloth ../assets
```

## Whose work it stands on

Bodies and faces begin from the base mesh and the targets of [MakeHuman](https://github.com/makehumancommunity/makehuman), which are [CC0](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.ASSETS.md). None of its code is here. The hair, the boots, the kit, the band and the movements were made for this game.
