# Mods of the team

Each folder is a mod that is in the gallery, and also something to learn from. They are made with what everybody has: `@zwosocial/mod` and `zwo`.

| | |
|---|---|
| `postais` | Messages that draw themselves: five animated cards, and an effect when they arrive |
| `verdade` | Truth or dare: a page that the whole chat shares, with turns that nobody can take from another |
| `pares` | A memory game drawn on a `Canvas`, played by two or by the whole group |

```sh
cd mods && bun install
bun run types
bun run test
npx zwo dev pares        # phones on your screen, playing with each other
```

A new one: `npx zwo new` inside `mods/`, with an id that begins with `zwo.`, which only the team can send. Put what matters in tests: `@zwosocial/mod/testing` gives a chat with as many
phones as you want and no screen.

`tools/icons.mjs` draws the icons of the mods and of the templates out of their `icon.svg`.
