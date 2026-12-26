# {{name}}

Um jogo de um dedo: segura para te agarrares a um papagaio, larga para voar. TypeScript e Canvas, sem motor.

```sh
npm install
npx zwo dev      # abre o Studio, com telemóveis no ecrã e um código para o teu
```

**Mexe primeiro aqui**

- `GRAVITY`, `PULL` e `REACH` em `src/world.ts`: o mesmo jogo fica pesado, leve ou impossível.
- `addKite` em `src/world.ts`: onde aparece cada papagaio, e o que muda com a distância.
- `drawChild` em `src/draw.ts`: quem é que voa.

**Os ficheiros**

- `src/main.ts`: liga tudo: as palavras, o dedo, o que se guarda e o cartão que se envia
- `src/world.ts`: as regras, sem saber como o jogo é desenhado
- `src/draw.ts`: o desenho, nas cores de quem joga
- `src/sound.ts`: as notas, feitas aqui, sem ficheiros de som
- `public/`: a página, o estilo, o ícone, a capa e o `zwo-game.json`, que diz ao Zwo o que o jogo é
- `tests/`: um voo do princípio ao fim. `npx zwo test` joga-o sozinho

Quando gostares do que tens: `npx zwo check` diz o que falta, e `npx zwo submit` envia.

---

A one-finger game: hold to catch a kite, let go to fly. TypeScript and Canvas, no engine.

```sh
npm install
npx zwo dev      # opens the Studio, with phones on the screen and a code for yours
```

**Change this first**

- `GRAVITY`, `PULL` and `REACH` in `src/world.ts`: the same game gets heavy, light or impossible.
- `addKite` in `src/world.ts`: where each kite appears, and what changes with the distance.
- `drawChild` in `src/draw.ts`: who it is that flies.

**The files**

- `src/main.ts`: ties it together: the words, the finger, what is kept and the card that is sent
- `src/world.ts`: the rules, which know nothing of how the game is drawn
- `src/draw.ts`: the picture, in the colours of whoever plays
- `src/sound.ts`: the notes, made here, with no sound files
- `public/`: the page, its style, the icon, the cover and `zwo-game.json`, which tells Zwo what the game is
- `tests/`: a flight from beginning to end. `npx zwo test` plays it by itself

When you like what you have: `npx zwo check` says what is missing, and `npx zwo submit` sends it.
