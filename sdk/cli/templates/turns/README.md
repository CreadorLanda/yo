# {{name}}

Ouri, o jogo de semear, para dois. O computador senta-se na cadeira que estiver vazia, e levanta-se quando chega alguém.

No Studio, abre outro telemóvel para jogares dos dois lados.

```sh
npm install
npx zwo dev      # abre o Studio, com telemóveis no ecrã e um código para o teu
```

**Mexe primeiro aqui**

- `src/rules.ts` inteiro: troca-o pelas regras do teu jogo. O resto espera um tabuleiro e uma lista de jogadas.
- `move` em `src/main.ts`: guarda o tabuleiro na sala e passa a vez. São duas linhas.
- `place` em `src/draw.ts`: como as sementes caem na cova.

**Os ficheiros**

- `src/main.ts`: a sala, as vezes, o dedo e as palavras
- `src/rules.ts`: as regras do ouri, e um jogador simples para a cadeira vazia
- `src/draw.ts`: o tabuleiro, deitado ou de pé, e as sementes a saltar
- `src/sound.ts`: as notas, feitas aqui, sem ficheiros de som
- `public/`: a página, o estilo, o ícone, a capa e o `zwo-game.json`, que diz ao Zwo o que o jogo é

Quando gostares do que tens: `npx zwo check` diz o que falta, e `npx zwo submit` envia.

---

Ouri, the sowing game, for two. The computer sits in a chair that is empty, and gets up when somebody arrives.

In the Studio, open another phone to play both sides.

```sh
npm install
npx zwo dev      # opens the Studio, with phones on the screen and a code for yours
```

**Change this first**

- All of `src/rules.ts`: put the rules of your own game there. The rest wants a board and a list of moves.
- `move` in `src/main.ts`: it sets the board in the room and passes the turn. It is two lines.
- `place` in `src/draw.ts`: how the seeds lie in a pit.

**The files**

- `src/main.ts`: the room, the turns, the finger and the words
- `src/rules.ts`: the rules of ouri, and a plain player for the empty chair
- `src/draw.ts`: the board, lying or standing, and the seeds that hop
- `src/sound.ts`: the notes, made here, with no sound files
- `public/`: the page, its style, the icon, the cover and `zwo-game.json`, which tells Zwo what the game is

When you like what you have: `npx zwo check` says what is missing, and `npx zwo submit` sends it.
