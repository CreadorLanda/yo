# @zwosocial/mod

Make mods for [Zwo](https://zwosocial.com): messages that draw themselves, commands, pages, effects and small games, inside a chat. You write TypeScript and JSX, and the app draws it with its own components, in the theme of each person.

```sh
npx zwo new      # pick a template
npx zwo dev      # phones on your screen, and a code for yours
```

```tsx
import { chat, messages } from '@zwosocial/mod/chat';
import { effects, Name, Text, View } from '@zwosocial/mod/ui';

// A message of your own, drawn by you in the chat.
messages.defineType('shake', {
  render: ({ from }) => (
    <View style={{ padding: 12 }}>
      <Text weight="bold"><Name of={from} /> shook the chat!</Text>
    </View>
  ),
  // What is read by whoever does not have the mod.
  words: () => ({ pt: 'Abanei a conversa!', en: 'I shook the chat!' }),
  onReceive: () => effects.shake({ durationMs: 600 }),
});

// A command: /shake
chat.commands.register('shake', ({ chat }) => chat.send({ type: 'shake' }));
```

## What is in it

| Module | |
|---|---|
| `@zwosocial/mod/chat` | messages, commands, buttons in the "+", actions on a message, members, what a whole chat shares |
| `@zwosocial/mod/ui` | components, hooks, pages, sheets, effects, the theme and the language of the person |
| `@zwosocial/mod/game` | `Canvas`, which draws like the one of the web, with pictures, sounds and fingers |
| `@zwosocial/mod/storage` | what a mod keeps on the phone |
| `@zwosocial/mod/net` | requests to the hosts of your manifest |
| `@zwosocial/mod/device` | one photo, one recording, one position, each time that the person says yes |
| `@zwosocial/mod/testing` | phones for your tests, with no screen |

Hooks are the ones you know: `useState`, `useEffect`, `useMemo`, `useRef`, `useReducer`, `useContext`.

## Something that a whole chat shares

```tsx
const votes = chat.shared('votes', {
  start: { funge: 0, arroz: 0 },
  do: {
    vote(state, by, what: 'funge' | 'arroz') {
      state[what]++;
    },
  },
});

function Poll() {
  const now = votes.use();
  return <Button label={`Funge: ${now.funge}`} onPress={() => votes.vote('funge')} />;
}
```

Each action goes sealed to everybody. Every phone does the same ones in the same order, so they all have the same thing, and there is no server of yours. It takes the permission `message.send`. `by.id` is who did it: look at it in every action, because a phone that is not as it should be can send any of them. `by.random()` gives the same number on every phone, and nobody knows it before: use it for draws and decks.

An action may only use the state, `by` and what it is given. Anything that is not the same on every phone (the time, a name, the language, `Math.random`) goes in as an argument: `votes.vote('funge', chat.me?.name)`. Keep the state small and only of what JSON can say: whoever comes to the chat later is told how things are, and that has to fit in 44 KB. If a new release does something else in an action, give the action another name, or the phones that did not update yet will have another state.

## Tests

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { group } from '@zwosocial/mod/testing';

test('a vote reaches everybody', async () => {
  const { phones: [yara, kiala], settle } = await group('src/main.tsx', ['Yara', 'Kiala']);
  yara.command('poll');
  await settle();
  yara.page().press('Funge: 0');
  await settle();
  assert.match(kiala.message(yara.sent[0]).text(), /Funge: 1/);
});
```

It is the engine of the app, so what passes here runs there. Time only goes when you say so: `await wait(60_000)` is a minute for the mod and nothing for you.

## What a mod can and cannot do

It runs in a closed engine: no page, no files, no `eval`, no code from anywhere else. It never sees the keys, the list of chats or what people wrote. It gets what the person allowed, and nothing opens or is sent unless they have just touched something.

| | |
|---|---|
| Memory | 28 MB |
| To load | 1.5 s of the processor |
| For an event, for a picture | 400 ms, 120 ms |
| The script, the whole package | 1 MB, 12 MB |
| Kept on the phone | 1 MB |
| The data of a message, an action on what is shared | 16 KB |
| Actions | 30 at once, and then 2 a second |

A mod that goes past one of these is stopped, and the console says why and where. The app goes on.

The guide is at [developers](https://github.com/CreadorLanda/yo/tree/main/developers), and everything has types: write `chat.` and look at what your editor says.

MIT
