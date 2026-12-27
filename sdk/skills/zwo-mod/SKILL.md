---
name: zwo-mod
description: Make or change a mod for Zwo (the messenger) - a new type of message, a slash command, a screen or list that a whole chat shares, effects, or a small game inside a chat. Use it when somebody asks for a Zwo mod, when a folder has a zwo-mod.json with a "script", or when code imports @zwosocial/mod.
---

# Make a mod for Zwo

A mod is TypeScript and JSX that runs in an engine of its own on the phone. The app draws it. There is no DOM and no Node.

## Steps

1. **Say back in one sentence what it does**, and choose a template:

   | | |
   |---|---|
   | `mod-message` | a type of message: how it is drawn, what happens when it comes |
   | `mod-command` | `/something`, with options |
   | `mod-screen` | a page, and a state that the whole chat shares |
   | `mod-game` | a canvas and a finger |

2. **Make it.** In a folder that has no project yet:

   ```sh
   npx zwo new mod-screen --name "Shopping" --yes --no-open
   cd shopping
   npx zwo test
   ```

   *It worked if* the last one says that all passed. If it did not, stop: the machine is missing something, and the message says what.

3. **Read** `README.md`, `src/` and `tests/` of the project. Keep the way it is written. What can be imported is in `node_modules/@zwosocial/mod/dist/*.d.ts`, with a word on each: read `ui.d.ts` before drawing, and `chat.d.ts` before sharing.

4. **Put the rules in a file of their own**, with no import from `@zwosocial/mod`: `src/rules.ts`. They are plain functions, and tests call them directly.

5. **Write the state before the screen**, when several people share it:

   ```ts
   import { chat } from '@zwosocial/mod/chat';

   type Item = { id: string; what: string; done: boolean };
   export const list = chat.shared('list', {
     start: { items: [] as Item[] },
     do: {
       add(now, by, what: string) {
         now.items.push({ id: `${by.at} ${by.id}`, what, done: false });
       },
       tick(now, _by, id: string) {
         const it = now.items.find((i) => i.id === id);
         if (it) it.done = !it.done;
       },
     },
   });
   ```

   An action runs on every phone, in the same order. So: no `Math.random()` (use `by.random()`), no `Date.now()` (use `by.at`), nothing from outside but its arguments. It is called without `by`: `list.add('Rice')`. In a component, `list.use()`.

6. **Draw it** with `@zwosocial/mod/ui`. Colours by name (`primary`, `text`, `surface`). Words with `t({ pt, en })`, or as `{ pt, en }` where it says so. A long list goes in `List`.

7. **Test it with two phones**, in `tests/`:

   ```ts
   import assert from 'node:assert/strict';
   import { test } from 'node:test';
   import { group } from '@zwosocial/mod/testing';

   test('what one adds, the other sees', async () => {
     const { phones: [yara, kiala], settle } = await group('src/main.tsx', ['Yara', 'Kiala'], { lang: 'en' });
     yara.button();
     kiala.button();
     await settle();
     yara.page().write('What is missing', 'Oil');
     yara.page().press('Add');
     await settle();
     assert.ok(kiala.page().has('Oil'));
     assert.deepEqual([...yara.logs, ...kiala.logs], []);
   });
   ```

   `has` looks at every word on the page, those inside an empty box too: write something that is not its placeholder.

   Write one more for a refused permission (`denied: ['message.send']`), and one for each thing that the person asked for.

8. **Look at it.** With the tools of `npx zwo mcp`: `phones` with 2, then `look`; again in dark, with `device: "small"`, with `letters: 1.6`, and in the other language.

9. **Put in `public/zwo-mod.json`** what it is: `about` in both languages, and only the permissions that it uses.

   ```sh
   npx zwo test
   npx zwo check
   ```

## It is done when

- `npx zwo test` passes, with a test of two phones and one of a refusal;
- `npx zwo check` says "The server takes this.", or only things that you explain;
- you saw it in light, in dark, small and with huge letters, and nothing was cut;
- `permissions` has nothing that is not used.

Tell the person what it does, what it asks for and why, and what you did not do. Do not send it: `npx zwo submit` is theirs to type.

## Common mistakes

| | |
|---|---|
| Sending from a timer, from `onReceive` or on opening | Only after a touch: `onPress`, a command, a button |
| `now = {...}` inside an action | Change `now` in place, or return the new state |
| State in `useState` that others should see | `chat.shared` |
| An object where words go: "This cannot be drawn" | Draw one of its fields |
| A state that only grows: past 44 KB new people cannot get it | Take out what is old |
| Fixed heights around text | Let it grow: letters go up to 1.6 |
| Asking for `network` for a picture | Put the picture in `public/resources/` |
