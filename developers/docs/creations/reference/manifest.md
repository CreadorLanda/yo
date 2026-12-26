---
description: 'Every field of zwo-game.json and zwo-mod.json, the categories, the sizes and the files that go in.'
title: 'The manifest'
---

<!-- Made by scripts/gen-reference.ts. Change it in the code, and run "bun run gen:reference". -->

# The manifest

The manifest tells Zwo what your package is. In a game it is called `zwo-game.json`. In everything else, `zwo-mod.json`. It is at the root of the package, which in a game, a 3D world and a mod of `zwo new` is the folder `public/`, and in a theme and a filter the folder of the project itself. `zwo new` writes it, and `npx zwo check` says what is wrong, with the line.

## A whole one {#example}

```json
{
  "format": "zwo.game",
  "version": 1,
  "id": "ao.exemplo.corrida",
  "release": "1.0.0",
  "name": "Corrida de Luanda",
  "about": {
    "pt": "Chega primeiro à Marginal.",
    "en": "Be first to the Marginal."
  },
  "category": "racing",
  "icon": "icon.png",
  "entry": "index.html",
  "orientation": "portrait",
  "cover": "cover.webp",
  "players": {
    "min": 1,
    "max": 8
  },
  "leaderboards": [
    {
      "id": "best",
      "name": {
        "pt": "Melhor tempo",
        "en": "Best time"
      },
      "order": "asc",
      "unit": "ms",
      "min": 10000,
      "max": 600000
    }
  ],
  "permissions": [
    "rooms",
    "leaderboard"
  ],
  "network": [],
  "age_rating": "9+",
  "locales": [
    "pt",
    "en"
  ]
}
```

## In all of them {#every}

| Field | |
|---|---|
| `format` | The manifest of a game is zwo-game.json with "format": "zwo.game". The one of a mod, theme or filter is zwo-mod.json with "format": "zwo.mod". Needed. |
| `id` | Use a name of yours backwards, with dots, like "ao.exemplo.corrida": 2 to 5 parts of small letters, numbers and -, with 5 to 64 characters. It does not change after you publish. Needed. |
| `release` | Write three numbers with dots, like "1.0.0". Each version you send has to be higher than the published one. Needed. |
| `name` | Write the name that people will see, up to 40 characters. Needed. |
| `about` | Say in one sentence what there is to do, in both languages: { "pt": "Chega primeiro à Marginal.", "en": "Be first to the Marginal." }. Up to 80 characters each. Needed. |
| `category` | Choose the one that best says what it is. It is where people will look for it. Needed. |
| `icon` | Put a square PNG or WebP, 256 to 1024 pixels, in the package, and write its path here: "icon.png". Needed. |
| `permissions` | It is a list, like ["storage", "share"]. With nothing to ask for, leave []. Needed. |
| `network` | Names of sites without https:// or paths, like "api.example.com". Up to 10. Needed. |
| `age_rating` | Use "4+", "9+", "13+" or "16+". Whoever is younger does not see it. Needed. |
| `locales` | It is a list of languages, like ["pt", "en"]. |
| `description` | Write { "pt": …, "en": … }, up to 2000 characters each, or delete the field. |
| `news` | Write { "pt": …, "en": … }, with what changed in this version, up to 500 characters each, or delete the field. |
| `tags` | Up to 8 short words for the search, like ["race", "luanda"]. |
| `screens` | Up to 6 paths of pictures of the package. |
| `min_app_version` | Write three numbers with dots, like "1.4.0", or delete the field. |

## Only in zwo-game.json {#game}

| Field | |
|---|---|
| `entry` | Write the page that opens the game: "index.html". Needed. |
| `cover` | Put a tall picture in the package, 9 by 19.5 (for example 1080 by 2340), and write its path here: "cover.webp". Needed. |
| `orientation` | Use "portrait", "landscape" or "any". Needed. |
| `engine` | It only tells people what it was made with. |
| `players` | Write how many people play: { "min": 1, "max": 8 }. The most is 8. |
| `leaderboards` | A board is written like this: { "id": "best", "name": { "pt": "Melhor tempo", "en": "Best time" }, "order": "asc", "unit": "ms", "min": 10000, "max": 600000 }. |
| `line` | Points in thousandths of the width and height of the cover, like [[500, 800], [480, 500]]. Without it the app draws one of its own. |

## Only in zwo-mod.json {#mod}

| Field | |
|---|---|
| `kind` | Use "mod", "theme" or "filter". |
| `script` | Write "script": { "entry": "main.js" }. If it is only colours and pictures, it is a theme: "kind": "theme". |
| `resources` | It is the folder of the pictures and sounds, like "resources/". |
| `dependencies` | You do not have to write it by hand: "zwo build" writes it for you. |
| `bot` | Write the name of a bot of yours, like "race_bot", or null. |
| `theme` | In a theme, "theme" is the path of the yo.design file: "resources/theme.yo.json". |
| `filter` | In a filter, "filter" is the path of the recipe: "filter.json". |

## Categories {#categories}

| | Categories |
|---|---|
| A game | `action`, `racing`, `puzzle`, `sports`, `cards`, `words`, `party`, `adventure`, `other` |
| A mod | `messages`, `group`, `games`, `tools`, `fun`, `other` |
| A theme | `minimal`, `colorful`, `dark`, `africa`, `seasonal`, `other` |
| A filter | `color`, `retro`, `beauty`, `fun`, `background`, `seasonal`, `other` |

## Sizes {#sizes}

| | The package | Files | Each file |
|---|---|---|---|
| A game | 120 MB | 2000 | 80 MB |
| A mod | 12 MB | 200 | 5 MB |
| A theme | 12 MB | 40 | 5 MB |
| A filter | 16 MB | 60 | 8 MB |

## Files that go in {#files}

| | |
|---|---|
| A game | `.aac` `.astc` `.atlas` `.avif` `.babylon` `.basis` `.bin` `.bmp` `.br` `.cfg` `.css` `.csv` `.dat` `.data` `.dds` `.drc` `.env` `.exr` `.fbx` `.flac` `.fnt` `.frag` `.fs` `.gif` `.glb` `.glsl` `.gltf` `.gz` `.hdr` `.htm` `.html` `.ico` `.ini` `.jpeg` `.jpg` `.js` `.json` `.ktx` `.ktx2` `.ldtk` `.m4a` `.m4v` `.map` `.md` `.mem` `.mid` `.mjs` `.mp3` `.mp4` `.mtl` `.obj` `.oga` `.ogg` `.ogv` `.opus` `.otf` `.pck` `.plist` `.ply` `.png` `.pvr` `.skel` `.splat` `.svg` `.symbols` `.tga` `.tmj` `.tmx` `.toml` `.tsj` `.tsv` `.tsx` `.ttf` `.txt` `.unityweb` `.vert` `.vrm` `.vs` `.wasm` `.wav` `.webm` `.webmanifest` `.webp` `.wgsl` `.woff` `.woff2` `.xhtml` `.xml` `.yaml` `.yml` `.zip` |
| A mod | `.aac` `.jpeg` `.jpg` `.js` `.json` `.m4a` `.md` `.mp3` `.ogg` `.otf` `.png` `.ttf` `.txt` `.wav` `.webp` `.woff2` |
| A theme | `.jpeg` `.jpg` `.json` `.md` `.png` `.txt` `.webp` |
| A filter | `.jpeg` `.jpg` `.json` `.md` `.png` `.sksl` `.txt` `.webp` |
