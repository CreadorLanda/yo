# {{name}}

Uma mensagem que abana a conversa de quem a recebe. É o começo mais pequeno: um tipo de mensagem, um comando e um botão.

```sh
npm install
npx zwo dev      # abre o Studio, com telemóveis no ecrã e um código para o teu
```

**Mexe primeiro aqui** (`src/main.tsx`)

- `render`: o que se vê na conversa. Experimenta um `<Canvas>`, uma `<Image>` ou mais texto.
- `onReceive`: troca `effects.shake` por `effects.confetti()` ou `effects.rain('🎈')`.
- `Shake`: junta o que quiseres enviar com a mensagem.

Quem não tem o mod lê o que `words` diz. `npm test` abre dois telemóveis no terminal.

---

A message that shakes the chat of whoever gets it. The smallest beginning: one type of message, one command and one button.

```sh
npm install
npx zwo dev      # opens the Studio, with phones on the screen and a code for yours
```

**Change this first** (`src/main.tsx`)

- `render`: what is seen in the chat. Try a `<Canvas>`, an `<Image>` or more words.
- `onReceive`: put `effects.confetti()` or `effects.rain('🎈')` in place of `effects.shake`.
- `Shake`: add whatever you want to send with the message.

Whoever does not have the mod reads what `words` says. `npm test` opens two phones in the terminal.
