# {{name}}

Um dongo desce um rio ao pôr do sol. 3D leve com o Three.js, em que tudo é feito de formas simples e das cores de quem joga.

```sh
npm install
npx zwo dev      # abre o Studio, com telemóveis no ecrã e um código para o teu
```

**Mexe primeiro aqui**

- `middle` e `half` em `src/river.ts`: por onde vai o rio, e que largura tem.
- `tones` em `src/scene.ts`: a hora do dia.
- `add` em `src/river.ts`: o que aparece na água.

**Os ficheiros**

- `src/main.ts`: liga tudo: as palavras, o dedo, o que se guarda e o cartão que se envia
- `src/river.ts`: o rio e o dongo, em metros, sem saber como se veem
- `src/scene.ts`: o que se vê
- `src/old-phones.ts`: duas ferramentas que o Three.js pede e que os telemóveis antigos não têm
- `src/sound.ts`: as notas, feitas aqui, sem ficheiros de som
- `public/`: a página, o estilo, o ícone, a capa e o `zwo-game.json`, que diz ao Zwo o que o jogo é

Quando gostares do que tens: `npx zwo check` diz o que falta, e `npx zwo submit` envia.

---

A dugout canoe goes down a river at sunset. Light 3D with Three.js, where everything is made of simple shapes and the colours of whoever plays.

```sh
npm install
npx zwo dev      # opens the Studio, with phones on the screen and a code for yours
```

**Change this first**

- `middle` and `half` in `src/river.ts`: where the river goes, and how wide it is.
- `tones` in `src/scene.ts`: the time of day.
- `add` in `src/river.ts`: what there is on the water.

**The files**

- `src/main.ts`: ties it together: the words, the finger, what is kept and the card that is sent
- `src/river.ts`: the river and the canoe, in metres, which know nothing of how they look
- `src/scene.ts`: what is seen
- `src/old-phones.ts`: two tools that Three.js wants and old phones do not have
- `src/sound.ts`: the notes, made here, with no sound files
- `public/`: the page, its style, the icon, the cover and `zwo-game.json`, which tells Zwo what the game is

When you like what you have: `npx zwo check` says what is missing, and `npx zwo submit` sends it.
