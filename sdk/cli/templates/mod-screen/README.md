# {{name}}

As contas do grupo: cada um junta o que pagou, e o mod diz quem recebe e quem deve. É igual em todos os telemóveis, sem servidor teu.

```sh
npm install
npx zwo dev      # abre o Studio, com telemóveis no ecrã e um código para o teu
```

**Mexe primeiro aqui**

- `balances` em `src/money.ts`: como se dividem as contas. Agora é em partes iguais.
- `book` em `src/money.ts`: o que o grupo partilha. Junta uma ação, e ela aparece em todos.
- `Page` em `src/main.tsx`: o ecrã. Os componentes já têm o tema de cada pessoa.

`npm test` abre dois telemóveis no terminal e faz contas nos dois.

---

The money of a group: each one adds what they paid, and the mod says who gets and who owes. It is the same on every phone, with no server of yours.

```sh
npm install
npx zwo dev      # opens the Studio, with phones on the screen and a code for yours
```

**Change this first**

- `balances` in `src/money.ts`: how it is split. Now it is in equal parts.
- `book` in `src/money.ts`: what the group shares. Add an action, and it reaches everybody.
- `Page` in `src/main.tsx`: the page. The components already have the theme of each person.

`npm test` opens two phones in the terminal and does the money on both.
