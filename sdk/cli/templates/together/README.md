# {{name}}

Batata quente para 2 a 8 pessoas, todas a correr ao mesmo tempo. Quem está sozinho foge de uma sombra até chegar alguém.

No Studio, abre mais telemóveis e joga com todos.

```sh
npm install
npx zwo dev      # abre o Studio, com telemóveis no ecrã e um código para o teu
```

**Mexe primeiro aqui**

- `fuse` em `src/rules.ts`: quanto tempo a batata arde.
- `walk` em `src/rules.ts`: como se corre, e o que atrapalha.
- `referee` em `src/main.ts`: um só telemóvel decide, e se sair, decide outro. É aqui que mudas as regras.

**Os ficheiros**

- `src/main.ts`: a sala, o árbitro, o dedo e as palavras
- `src/rules.ts`: as regras, iguais em todos os telemóveis
- `src/draw.ts`: o desenho, com a cara de cada pessoa
- `src/sound.ts`: as notas, feitas aqui, sem ficheiros de som
- `public/`: a página, o estilo, o ícone, a capa e o `zwo-game.json`, que diz ao Zwo o que o jogo é
- `tests/`: dois no mesmo pátio, e o que acontece quando sai quem decide. `npx zwo test` joga-os sozinho

Quando gostares do que tens: `npx zwo check` diz o que falta, e `npx zwo submit` envia.

---

Hot potato for 2 to 8 people, all running at the same time. Whoever is alone runs from a shadow until somebody comes.

In the Studio, open more phones and play with all of them.

```sh
npm install
npx zwo dev      # opens the Studio, with phones on the screen and a code for yours
```

**Change this first**

- `fuse` in `src/rules.ts`: how long the potato burns.
- `walk` in `src/rules.ts`: how people run, and what is in the way.
- `referee` in `src/main.ts`: one phone alone decides, and if it leaves another one does. This is where you change the rules.

**The files**

- `src/main.ts`: the room, the referee, the finger and the words
- `src/rules.ts`: the rules, the same on every phone
- `src/draw.ts`: the picture, with the face of each person
- `src/sound.ts`: the notes, made here, with no sound files
- `public/`: the page, its style, the icon, the cover and `zwo-game.json`, which tells Zwo what the game is
- `tests/`: two in the same yard, and what happens when whoever decides leaves. `npx zwo test` plays them by itself

When you like what you have: `npx zwo check` says what is missing, and `npx zwo submit` sends it.
