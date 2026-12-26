---
description: 'Todos os campos de zwo-game.json e de zwo-mod.json, as categorias, os tamanhos e os ficheiros que entram.'
title: 'O manifesto'
---

<!-- Made by scripts/gen-reference.ts. Change it in the code, and run "bun run gen:reference". -->

# O manifesto

O manifesto diz ao Zwo o que o teu pacote é. Num jogo chama-se `zwo-game.json`. Em tudo o resto, `zwo-mod.json`. Fica na raiz do pacote, que num jogo, num mundo 3D e num mod do `zwo new` é a pasta `public/`, e num tema e num filtro é a própria pasta do projeto. O `zwo new` escreve-o, e o `npx zwo check` diz o que está mal, com a linha.

## Inteiro {#example}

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

## Em todos {#every}

| Campo | |
|---|---|
| `format` | O manifesto de um jogo é zwo-game.json com "format": "zwo.game". O de um mod, tema ou filtro é zwo-mod.json com "format": "zwo.mod". Obrigatório. |
| `id` | Use um nome seu ao contrário, com pontos, como "ao.exemplo.corrida": 2 a 5 partes de letras minúsculas, números e -, com 5 a 64 caracteres. Não muda depois de publicar. Obrigatório. |
| `release` | Escreva três números com pontos, como "1.0.0". Cada versão enviada tem de ser maior do que a publicada. Obrigatório. |
| `name` | Escreva o nome que as pessoas vão ver, com até 40 caracteres. Obrigatório. |
| `about` | Diga numa frase o que há para fazer, nas duas línguas: { "pt": "Chega primeiro à Marginal.", "en": "Be first to the Marginal." }. Até 80 caracteres cada. Obrigatório. |
| `category` | Escolha a que melhor diz o que é. É onde as pessoas o vão procurar. Obrigatório. |
| `icon` | Ponha um PNG ou WebP quadrado, de 256 a 1024 pontos, no pacote, e escreva aqui o caminho: "icon.png". Obrigatório. |
| `permissions` | É uma lista, como ["storage", "share"]. Sem nada para pedir, deixe []. Obrigatório. |
| `network` | São nomes de sites sem https:// nem caminhos, como "api.exemplo.ao". Até 10. Obrigatório. |
| `age_rating` | Use "4+", "9+", "13+" ou "16+". Quem é mais novo do que isso não o vê. Obrigatório. |
| `locales` | É uma lista de línguas, como ["pt", "en"]. |
| `description` | Escreva { "pt": …, "en": … }, com até 2000 caracteres cada, ou apague o campo. |
| `news` | Escreva { "pt": …, "en": … }, com o que mudou nesta versão, até 500 caracteres cada, ou apague o campo. |
| `tags` | São até 8 palavras curtas para a pesquisa, como ["corrida", "luanda"]. |
| `screens` | São até 6 caminhos de imagens do pacote. |
| `min_app_version` | Escreva três números com pontos, como "1.4.0", ou apague o campo. |

## Só em zwo-game.json {#game}

| Campo | |
|---|---|
| `entry` | Escreva a página que abre o jogo: "index.html". Obrigatório. |
| `cover` | Ponha no pacote uma imagem ao alto, de 9 por 19,5 (por exemplo 1080 por 2340), e escreva aqui o caminho: "cover.webp". Obrigatório. |
| `orientation` | Use "portrait" (ao alto), "landscape" (deitado) ou "any". Obrigatório. |
| `engine` | Só serve para dizer às pessoas com que foi feito. |
| `players` | Escreva quantas pessoas jogam: { "min": 1, "max": 8 }. O máximo é 8. |
| `leaderboards` | Um quadro escreve-se assim: { "id": "best", "name": { "pt": "Melhor tempo", "en": "Best time" }, "order": "asc", "unit": "ms", "min": 10000, "max": 600000 }. |
| `line` | São pontos em milésimos da largura e da altura da capa, como [[500, 800], [480, 500]]. Sem ela, a app desenha uma sua. |

## Só em zwo-mod.json {#mod}

| Campo | |
|---|---|
| `kind` | Use "mod", "theme" ou "filter". |
| `script` | Escreva "script": { "entry": "main.js" }. Se só são cores e imagens, é um tema: "kind": "theme". |
| `resources` | É a pasta das imagens e sons, como "resources/". |
| `dependencies` | Não precisa de o escrever à mão: "zwo build" escreve-o por si. |
| `bot` | Escreva o nome de um bot seu, como "corrida_bot", ou null. |
| `theme` | Num tema, "theme" é o caminho do ficheiro yo.design: "resources/theme.yo.json". |
| `filter` | Num filtro, "filter" é o caminho da receita: "filter.json". |

## Categorias {#categories}

| | Categorias |
|---|---|
| Um jogo | `action`, `racing`, `puzzle`, `sports`, `cards`, `words`, `party`, `adventure`, `other` |
| Um mod | `messages`, `group`, `games`, `tools`, `fun`, `other` |
| Um tema | `minimal`, `colorful`, `dark`, `africa`, `seasonal`, `other` |
| Um filtro | `color`, `retro`, `beauty`, `fun`, `background`, `seasonal`, `other` |

## Tamanhos {#sizes}

| | O pacote | Ficheiros | Cada ficheiro |
|---|---|---|---|
| Um jogo | 120 MB | 2000 | 80 MB |
| Um mod | 12 MB | 200 | 5 MB |
| Um tema | 12 MB | 40 | 5 MB |
| Um filtro | 16 MB | 60 | 8 MB |

## Ficheiros que entram {#files}

| | |
|---|---|
| Um jogo | `.aac` `.astc` `.atlas` `.avif` `.babylon` `.basis` `.bin` `.bmp` `.br` `.cfg` `.css` `.csv` `.dat` `.data` `.dds` `.drc` `.env` `.exr` `.fbx` `.flac` `.fnt` `.frag` `.fs` `.gif` `.glb` `.glsl` `.gltf` `.gz` `.hdr` `.htm` `.html` `.ico` `.ini` `.jpeg` `.jpg` `.js` `.json` `.ktx` `.ktx2` `.ldtk` `.m4a` `.m4v` `.map` `.md` `.mem` `.mid` `.mjs` `.mp3` `.mp4` `.mtl` `.obj` `.oga` `.ogg` `.ogv` `.opus` `.otf` `.pck` `.plist` `.ply` `.png` `.pvr` `.skel` `.splat` `.svg` `.symbols` `.tga` `.tmj` `.tmx` `.toml` `.tsj` `.tsv` `.tsx` `.ttf` `.txt` `.unityweb` `.vert` `.vrm` `.vs` `.wasm` `.wav` `.webm` `.webmanifest` `.webp` `.wgsl` `.woff` `.woff2` `.xhtml` `.xml` `.yaml` `.yml` `.zip` |
| Um mod | `.aac` `.jpeg` `.jpg` `.js` `.json` `.m4a` `.md` `.mp3` `.ogg` `.otf` `.png` `.ttf` `.txt` `.wav` `.webp` `.woff2` |
| Um tema | `.jpeg` `.jpg` `.json` `.md` `.png` `.txt` `.webp` |
| Um filtro | `.jpeg` `.jpg` `.json` `.md` `.png` `.sksl` `.txt` `.webp` |
