# {{name}}

Um tema para o Zwo: as cores e as formas da app, de dia e de noite.

```sh
npx zwo dev      # abre o Studio, com a conversa, a lista e as definições vestidas com o tema
npx zwo test     # lê o tema como a app o lê, e vê se as palavras se leem
npx zwo check    # o que a galeria diria dele
npx zwo submit   # envia para a revisão, e daí para a galeria
```

- `resources/theme.yo.json`: as cores, de dia em `"light"` e de noite em `"dark"`, e as formas em `"layout"`. No Studio, toque numa cor para a mudar
- `resources/leaves-*.webp`: as imagens por trás da conversa
- `zwo-mod.json`: o que o tema é, para a galeria
- `tests/theme.test.ts`: fica fora do que é enviado, como o `package.json` e este texto

---

A theme for Zwo: the colours and the shapes of the app, by day and by night.

```sh
npx zwo dev      # opens the Studio, with a chat, the list of chats and the settings wearing it
npx zwo test     # reads the theme as the app does, and sees whether words can be read
npx zwo check    # what the gallery would say of it
npx zwo submit   # to the review, and from there to the gallery
```

- `resources/theme.yo.json`: the colours, by day in `"light"` and by night in `"dark"`, and the shapes in `"layout"`. In the Studio, touch a colour to change it
- `resources/leaves-*.webp`: the pictures behind the chat
- `zwo-mod.json`: what the theme is, for the gallery
- `tests/theme.test.ts`: stays out of what is sent, like `package.json` and this text
