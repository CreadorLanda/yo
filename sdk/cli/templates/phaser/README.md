# {{name}}

Uma bola corta fios de missangas, e tudo o que está abaixo do corte cai. Com o Phaser 4 e a física dele.

```sh
npm install
npx zwo dev      # abre o Studio, com telemóveis no ecrã e um código para o teu
```

**Mexe primeiro aqui**

- `SPEED` e `STRINGS` em `src/beads.ts`: a pressa da bola e quantos fios há.
- `every` em `update`: a que ritmo os fios crescem.
- `take`: o que acontece quando apanhas uma missanga dourada.

**Os ficheiros**

- `src/main.ts`: abre o Phaser e trata das palavras, do que se guarda e do cartão que se envia
- `src/beads.ts`: a cena: fios, bola, raquete e colisões
- `src/sound.ts`: as notas, feitas aqui, sem ficheiros de som
- `public/`: a página, o estilo, o ícone, a capa e o `zwo-game.json`, que diz ao Zwo o que o jogo é

Quando gostares do que tens: `npx zwo check` diz o que falta, e `npx zwo submit` envia.

---

A ball cuts strings of beads, and all that is below the cut falls. With Phaser 4 and its physics.

```sh
npm install
npx zwo dev      # opens the Studio, with phones on the screen and a code for yours
```

**Change this first**

- `SPEED` and `STRINGS` in `src/beads.ts`: how fast the ball is, and how many strings there are.
- `every` in `update`: how fast the strings grow.
- `take`: what happens when you catch a golden bead.

**The files**

- `src/main.ts`: opens Phaser and looks after the words, what is kept and the card that is sent
- `src/beads.ts`: the scene: strings, ball, bat and collisions
- `src/sound.ts`: the notes, made here, with no sound files
- `public/`: the page, its style, the icon, the cover and `zwo-game.json`, which tells Zwo what the game is

When you like what you have: `npx zwo check` says what is missing, and `npx zwo submit` sends it.
