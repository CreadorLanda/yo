# Making creations for Zwo — guide for coding agents

You are making a mod, a web game, a 3D world, a theme or a filter for Zwo, an end-to-end encrypted messenger. It runs on the phone of whoever wants it, inside the app, with no server. (For something that answers by itself in a chat, read [BOTS.md](BOTS.md).)

Everything there is to read is in one file: <https://creadorlanda.github.io/yo/llms-creations.txt>. The steps of each job are in [skills/](skills).

## Which one

| The person wants | Template |
|---|---|
| a new kind of message | `mod-message` |
| a command, like `/dice` | `mod-command` |
| a list, a vote, money, anything the whole chat shares | `mod-screen` |
| a small game in the chat, drawn with shapes | `mod-game` |
| a place in 3D where friends run and jump | `world` |
| a game with its own look | `canvas`, `phaser`, `three`, `godot`, `unity` |
| a game where several play at once, or in turns | `together`, `turns` |
| other colours for the app | `theme` |
| another look for photos and videos | `filter-lut`, `filter-frame`, `filter-shader` |

## Recipe

1. **Begin from a template.** Never from an empty folder.

   ```sh
   npx zwo new mod-screen --name "Shopping" --yes --no-open
   cd shopping
   ```

2. **Read its code before writing, and its README when it has one.** Each template is small, whole, and shows how it is done here.
3. **Change a little, and look.** With the tools of `npx zwo mcp`: `look` after each change, on two phones, in dark, on a small phone, in the other language. Without them: `npx zwo test` and `npx zwo check`.
4. **Write tests as you go**, in `tests/*.test.ts`: what it does with two people, and what it does when the person says no and when there is no network.
5. **Finish with both of these in green**, and say so with what they printed:

   ```sh
   npx zwo test
   npx zwo check
   ```

6. **Do not send it.** `npx zwo submit` is typed by the person. So is `npx zwo beta`, unless they asked you to.

## Rules that do not bend

- **A mod has no page.** No `document`, `window`, `localStorage`, `eval`, `import()`, and no Node. Components come from `@zwosocial/mod/ui`, and `fetch` from `@zwosocial/mod/net`.
- **A web game runs in a closed page.** Its own files, and nothing else. `zwo.storage` in place of `localStorage`. A host has to be in `network`, and a library has to be in the package.
- **`await zwo.ready()` is the first line of a web game**, before anything is drawn. In a 3D world `open()` does it.
- **What several people see is shared, and not a variable**: `chat.shared` in a mod, `room.set` and `room.me.set` in a game, `world.set` and `who.set` in a world.
- **In a mod, a message goes out only after a touch** of the person, within 15 seconds. Never from a timer, from `onReceive`, nor on opening.
- **Ask for the fewest permissions**, and go on when one is refused.
- **Never write a colour by hand in a mod**: names of the theme (`primary`, `text`, `surface`). In a game, `zwo.theme`.
- **Every word that a person reads is in `pt` and in `en`.**
- **Nothing that belongs to others**: no brands, no characters, no music. No money, no betting, no measuring of people, no ads.
- **No key in the code.** Everything in a package can be read by anybody.

## A mod, whole

```tsx title="src/main.tsx" project="coming" called="Who comes"
import { chat, useChat } from '@zwosocial/mod/chat';
import { Avatar, Button, Row, t, Text, View } from '@zwosocial/mod/ui';

const NAME = { pt: 'Quem vem', en: 'Who comes' };

// What the whole chat shares, and what can be done to it. Every phone does the same actions in the same order.
const coming = chat.shared('coming', {
  start: { who: [] as string[] },
  do: {
    toggle(now, by) {
      const i = now.who.indexOf(by.id);
      if (i < 0) now.who.push(by.id);
      else now.who.splice(i, 1);
    },
  },
});

function Page() {
  const { me, members } = useChat();
  const { who } = coming.use();
  const mine = who.includes(me?.id ?? '');
  return (
    <View style={{ padding: 20, gap: 16 }}>
      <Text kind="title">{t({ pt: `${who.length} vêm`, en: `${who.length} coming` })}</Text>
      <Row style={{ gap: 6, wrap: true }}>
        {members.filter((m) => who.includes(m.id)).map((m) => <Avatar key={m.id} of={m} size={36} />)}
      </Row>
      <Button kind={mine ? 'plain' : 'main'} label={mine ? t({ pt: 'Afinal não posso', en: 'I cannot, after all' }) : t({ pt: 'Eu vou', en: 'I am coming' })} onPress={() => coming.toggle()} />
    </View>
  );
}

chat.composer.addButton({ icon: 'people', label: NAME, onPress: ({ chat: here }) => here.openScreen(() => <Page />, { title: t(NAME) }) });
```

```json title="public/zwo-mod.json" project="coming"
"permissions": ["chat.context", "message.send"]
```

## A web game, whole

```ts title="src/main.ts" project="touch" called="Touches"
import { zwo } from '@zwosocial/games';

await zwo.ready();
let points = zwo.storage.get('points', 0);
const button = document.createElement('button');
button.style.cssText = `position:fixed;inset:0;border:0;font:700 64px system-ui;color:var(--zwo-on-main);background:var(--zwo-main)`;
button.textContent = String(points);
button.onclick = () => {
  zwo.storage.set('points', ++points);
  zwo.haptic('light');
  button.textContent = String(points);
};
document.body.append(button);
zwo.painted();
```

```json title="public/zwo-game.json" project="touch"
"permissions": ["storage"],
"leaderboards": []
```

## A 3D world, whole

**Winning needs no code.** It is one part of the world file, and the kit does the count, the clock, the rounds, the winner and the podium:

```json title="src/ilha.world.json" project="race" called="Race"
"rules": {
  "wins": { "who": "first" },
  "round": { "lasts": 90 }
}
```

`who` is `first` (the world needs a `finish`), `most` or `fewest` with `"of": "moedas"` (it needs things that give them), `last` or `longest` (somewhere to fall). There are also `lives`, `teams`, `back`, `water` and `podium`: [all of it](https://creadorlanda.github.io/yo/creations/worlds/winning). Games that are whole already: `world-course`, `world-coins`, `world-race`, `world-village`.

Code is for what happens on top of the rules:

```ts title="src/main.ts" project="race"
import { open } from '@zwosocial/world';
import ilha from './ilha.world.json';

const world = await open(ilha, { together: true });
const race = world.rounds(); // the round of the file
race.on('start', () => world.title({ pt: 'Corre', en: 'Run' }));
race.on('end', (places) => places[0]?.play('dance'));
world.points('moedas', { words: { pt: 'moedas', en: 'coins' } });
```

The world itself is `src/ilha.world.json` (each template has its own name for it), one thing on each line. Change it with the tools `world_*` of `npx zwo mcp`, and end with `world_check`: it says what nobody can get to.

## Limits

| | Mod | Web game |
|---|---|---|
| Package | 12 MB, 200 files, 1 MB of code | 120 MB, 2,000 files. Aim under 10 MB |
| Kept on the phone | 1 MB | 64 KB, 64 names |
| Shared | 44 KB, 16 KB each action, 30 at once and then 2 a second | 64 KB in the room, 16 KB each message, 60 a second |
| People | the chat | 8 seats, 16 in all |
| Time | 1.5 s to load, 400 ms an event, 120 ms a frame | 50 frames a second on a cheap phone |
| Network | 10 requests at once, 30 a minute, 1 MB each | the hosts of `network` |

## What goes wrong most often

| | |
|---|---|
| It works for one person, and the other sees nothing | A variable where something shared goes |
| `A mod sends only right after the person touched something of it.` | Send from `onPress`, a command or a button |
| The game is white in the Studio | `zwo.ready()` was not awaited, or a file comes from another site. Read the console |
| `code.eval` in the check | A library makes code out of text. Use its version without it, or another library |
| `manifest.about` in the check | `about` needs `pt` and `en`, up to 80 letters each |
| It cannot be read in the dark | A colour was written by hand |
| Words are cut with large letters | A fixed height on something with text. Let it grow |
| A sound does not play on an iPhone | It is OGG. Use M4A or MP3 |

Every rule of the check, with what to do: <https://creadorlanda.github.io/yo/creations/checks>.
