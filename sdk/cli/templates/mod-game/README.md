# {{name}}

Um quadro branco onde todo o grupo desenha com o dedo. Tem o que um jogo pequeno precisa: um `Canvas`, o dedo e estado partilhado.

```sh
npm install
npx zwo dev      # abre o Studio, com telemóveis no ecrã e um código para o teu
```

**Mexe primeiro aqui**

- `paint` em `src/main.tsx`: o que se vê no quadro. É o Canvas da web, com as mesmas chamadas.
- `board` em `src/board.ts`: o que o grupo partilha. Junta uma ação, e ela acontece em todos os telemóveis, pela mesma ordem.
- Faz dele um jogo: um desenha uma palavra, os outros adivinham na conversa.

`by.random()` dá o mesmo número em todos os telemóveis: usa-o para sorteios e baralhos. `npm test` abre dois telemóveis no terminal.

---

A white board where the whole group draws with a finger. It has what a small game needs: a `Canvas`, the finger and shared state.

```sh
npm install
npx zwo dev      # opens the Studio, with phones on the screen and a code for yours
```

**Change this first**

- `paint` in `src/main.tsx`: what is on the board. It is the Canvas of the web, with the same calls.
- `board` in `src/board.ts`: what the group shares. Add an action, and it happens on every phone, in the same order.
- Make it a game: one draws a word, the others guess in the chat.

`by.random()` gives the same number on every phone: use it for draws and decks. `npm test` opens two phones in the terminal.
