# {{name}}

Um percurso no céu. Ganha quem chega primeiro à meta, e quem cai volta à última porta de passagem.

```sh
npm install
npx zwo dev      # abre o Studio, com telemóveis no ecrã e um código para o teu
```

**Mexe primeiro aqui**

No Studio, carrega em **Mundo**, ao cimo. Põe mais uma plataforma antes da meta: o arco diz até onde se salta. Depois carrega em **Jogar**, e cais lá dentro. Os telemóveis mudam enquanto fazes.

**Os ficheiros**

- `src/percurso.world.json`: o mundo e as regras. É o Studio que o escreve, uma coisa em cada linha, e também se muda à mão
- `src/main.ts`: o que é só deste jogo. Ainda não há nada: o mundo já sabe jogar-se
- `tests/percurso.test.ts`: joga-se do princípio ao fim com amigos, sem ecrã. `npx zwo test` corre-o num instante
- `public/`: a página, o ícone, a capa e o `zwo-game.json`, que diz ao Zwo o que o jogo é

Quando gostares do que tens: `npx zwo check` diz o que falta, e `npx zwo submit` envia.

---

A course in the sky. Who gets to the finish first wins, and who falls comes back to the last checkpoint.

```sh
npm install
npx zwo dev      # opens the Studio, with phones on the screen and a code for yours
```

**Change this first**

In the Studio, press **World**, at the top. Put one more pad before the finish: the arc says how far a jump goes. Then press **Play**, and you fall into it. The phones change while you build.

**The files**

- `src/percurso.world.json`: the world and the rules. The Studio writes it, one thing on each line, and it can be changed by hand too
- `src/main.ts`: what is only of this game. There is nothing yet: the world knows how to be played
- `tests/percurso.test.ts`: it is played from end to end with friends, with no screen. `npx zwo test` runs it in a moment
- `public/`: the page, the icon, the cover and `zwo-game.json`, which tells Zwo what the game is

When you like what you have: `npx zwo check` says what is missing, and `npx zwo submit` sends it.
