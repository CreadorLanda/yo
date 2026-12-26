# {{name}}

Uma ilha com moedas, uma mola, plataformas que se mexem e uma meta no céu. Os amigos correm nela contigo.

```sh
npm install
npx zwo dev      # abre o Studio, com telemóveis no ecrã e um código para o teu
```

**Mexe primeiro aqui**

No Studio, carrega em **Mundo**, ao cimo. Tira uma peça da prateleira e larga-a na ilha, molda o chão com a mão, e carrega em **Jogar**: cais lá dentro. Os telemóveis mudam enquanto fazes.

**Os ficheiros**

- `src/ilha.world.json`: a ilha e as regras. É o Studio que a escreve, uma coisa em cada linha, e também se muda à mão
- `src/main.ts`: o que é só deste jogo: o que se diz ao apanhar uma moeda, e os confetes de quem chega
- `tests/ilha.test.ts`: duas pessoas na ilha, sem ecrã. `npx zwo test` corre-o num instante
- `public/`: a página, o ícone, a capa e o `zwo-game.json`, que diz ao Zwo o que o jogo é

Um modelo teu, `.glb`, larga-se em cima do mundo, e fica na prateleira com as outras peças.

Quando gostares do que tens: `npx zwo check` diz o que falta, e `npx zwo submit` envia.

---

An island with coins, a spring, pads that move and a finish in the sky. Your friends run in it with you.

```sh
npm install
npx zwo dev      # opens the Studio, with phones on the screen and a code for yours
```

**Change this first**

In the Studio, press **World**, at the top. Take a piece off the shelf and drop it on the island, shape the ground with your hand, and press **Play**: you fall into it. The phones change while you build.

**The files**

- `src/ilha.world.json`: the island and its rules. The Studio writes it, one thing on each line, and it can be changed by hand too
- `src/main.ts`: what is only of this game: what is said when a coin is taken, and the confetti for whoever arrives
- `tests/ilha.test.ts`: two people on the island, with no screen. `npx zwo test` runs it in a moment
- `public/`: the page, the icon, the cover and `zwo-game.json`, which tells Zwo what the game is

A model of yours, `.glb`, is dropped onto the world, and stays on the shelf with the other pieces.

When you like what you have: `npx zwo check` says what is missing, and `npx zwo submit` sends it.
