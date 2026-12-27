# zwo

Make games, mods, themes and filters for [Zwo](https://github.com/CreadorLanda/yo), the messenger. One command takes you from
nothing to eight phones playing together on your screen, and from there to the gallery.

```sh
npx zwo new
```

It asks three things, and the Studio opens with something that already runs. You need [Node](https://nodejs.org) 20 or newer;
[Bun](https://bun.sh) will do too. Chrome, Edge or Chromium gives you real touches and a slow phone; any other browser does the
rest. Nothing is sent anywhere until you send it, and nothing counts what you do.

- [The Studio](#the-studio)
- [What to start from](#what-to-start-from)
- [Projects](#projects)
- [The check](#the-check)
- [Tests](#tests)
- [Your phone, your testers, the gallery](#your-phone-your-testers-the-gallery)
- [For an agent](#for-an-agent)
- [In CI](#in-ci)
- [Every command](#every-command)

## The Studio

`zwo dev` opens it. Up to eight phones, each of somebody, each held to the rules of the app: what works here works there. Save
a file and it is on all of them in a moment, with whoever was playing still at the table.

Under the phones is how they are: the theme, light or dark, the size, the language, the letters, the network, and what can
happen to a phone (it falls for ten seconds, somebody calls, the game is closed). Pick one phone to change only that one. At the
side is what they say: the console, with the line of your code; the frames of the last minute; the room, as each one sees it;
what is kept; how the gallery will show it; and what the check says, as you save.

Everything has a key, shown when you point at it. **Ctrl K** finds anything by its name. While a game has the keyboard, hold
**Alt**.

A 3D world is made with your hands. In **World**, at the top, you take pieces off a shelf and drop them, shape and paint the
ground, choose the light, say what each thing does in sentences whose numbers you drag, and press **P** to fall into it.
It shows how far a jump goes, says what nobody can get to, and puts it right with one touch. In **Rules** you say how one wins,
with rounds, lives, teams and a podium, and no code. A project may have several worlds: the name at the bottom changes from one to
another, and makes a new one, empty or out of a small game that is whole. The phones change while you build.

What you are making decides what is there:

| | On the phones | At the side |
|---|---|---|
| a game | the game, with the app around it | console, frames, room, kept, page, check |
| a mod | a chat with the mod in it | console, effort, what the mod offers, kept, page, check |
| a theme | a chat, the list of chats and the settings, wearing it | colours, shapes, page, check |
| a filter | the camera of the app with it on: sample pictures, a picture of yours, or the camera of this computer | controls, check, page |

A theme is painted right there. Touch a colour to change it, or press **I** and touch the thing on the phone whose colour you
want. What can hardly be read is said, with the nearest colour that can. Each change goes into your file, and only there:
**Ctrl Z** takes it back.

## What to start from

`zwo new --list` has all of them.

| | |
|---|---|
| `world` | an island in 3D with friends in it, made by hand; `zwo new my-island` makes one with that name |
| `world-course`, `world-coins`, `world-race`, `world-village` | small 3D games that are whole already: an obstacle course, coins against the clock, buggies in a canyon, a village to be in |
| `world-empty` | a 3D beach with nothing on it |
| `canvas` | a game with one finger and no engine |
| `phaser`, `three` | the same with an engine, in two and in three dimensions |
| `together`, `turns` | games for friends: at the same time, or one after the other |
| `godot` | a game made in Godot |
| `mod-message`, `mod-command`, `mod-screen`, `mod-game` | what a mod can be |
| `theme` | colours, shapes and pictures |
| `filter-lut` | a table of colours, made in any photo editor |
| `filter-shader` | a program for the graphics card, that follows the finger |
| `filter-frame` | a frame that is the right size on any photo or video |

`npm create zwo` does the same as `npx zwo new`.

## Projects

A folder with `zwo-game.json` or `zwo-mod.json` in it is a package as it is: plain HTML needs nothing else. With a
`zwo.config.json` it is made first:

```json
{ "build": { "entry": "src/main.ts", "public": "public", "out": "dist" } }
```

`entry` is bundled, `public` is copied, and `out` gets the package when you ask for it with `zwo build`. TypeScript and JSX work
without any setting. An engine exports by itself:

```json
{ "run": "godot --headless --export-release Zwo build/index.html", "out": "build", "public": "zwo" }
```

`run` is any command. The Studio runs it the first time, and again when you press **B**; it watches `out` and shows what comes.

## The check

`zwo check` says what the server would say, with the very same code: what it would refuse, what the reviewer will look at, and
what would be better. Each thing comes with the file, the line and what to do.

`zwo check --fix` does what needs no taste: it makes the icon square and of the right size, and photographs the game when there is
no cover.

## Tests

Games are played by `tests/*.test.ts`, on as many phones as they ask for:

```ts
import { expect, test } from 'zwo/test';

test('two race', async ({ play }) => {
  const [yara, kiluanji] = await play(2);
  await yara.tap('text=Start');
  await kiluanji.see('#go');
  await yara.drag([['50%', '80%'], ['50%', '20%']]);
  expect(await kiluanji.eval(() => document.querySelector('#score').textContent)).toBe('1');
});
```

A player can `tap`, `hold`, `drag` and press a `key`; wait for something with `see`; look with `shot`, `looksLike`, `room`, `kept`,
`console` and `frames`; and have something happen to it with `network`, `fall`, `ring`, `leave` and `set`. The luck is the same in
every run, so what passes once passes again. `zwo test --show` lets you watch, and what fails leaves a picture in `.zwo/failures`.
All of it, with a word on each, is in the types of `zwo/test`.

Mods are tested with `node:test` and the phones of `@zwosocial/mod/testing`, which need no browser. `zwo test` runs those too,
and so it does with the tests of a 3D world that import `@zwosocial/world/testing`. A game may have some of each.

## Your phone, your testers, the gallery

```sh
zwo login     # a code on the screen; say yes on your phone
zwo dev       # then "On my phone": it opens there, and changes each time you save
zwo beta      # to your testers, at once
zwo submit    # to the review, and from there to the gallery
```

The first time, open Zwo on your phone, in Settings, Make for Zwo. `zwo submit` shows what the reviewer and the people will see,
asks once, and sends only what the server does not have. If the line falls it goes on from where it was.

`zwo status --watch` waits for the answer. `zwo publish 1.2.0` goes back to an older version in a second. `zwo testers link` makes a
link to invite people with; `zwo errors` and `zwo feedback` bring what broke for them, on your own lines, and what they said.

The token of this computer is in your settings folder, for you alone to read. It is never in the project and never shown.
`zwo logout` ends it.

## For an agent

`zwo mcp` is an MCP server over stdio. An agent can start a project, open it on up to eight phones, look at them, touch, drag, press
keys, read the console and the room, measure the frames, run the tests and the check. It can make a 3D world too: read it, see it
from any side, put and move many things at once, shape the ground, and ask what nobody can get to. Sending to your testers needs you to have
started it with `--yes`. Sending to the review is always yours: it answers with what would be sent, and the command to type.

```json
{ "mcpServers": { "zwo": { "command": "npx", "args": ["zwo", "mcp"] } } }
```

## In CI

Every command works without questions: `--json` answers for machines, `NO_COLOR` is respected, and the exit code is 0 for right, 1
for something wrong in the project, 2 for something wrong in what was typed, 3 when it needs `zwo login`, and 4 when the server said no
or was not there.

```sh
npx zwo check --json
npx zwo test
ZWO_TOKEN=… npx zwo beta --yes
```

`ZWO_TOKEN` takes the place of `zwo login`, and `ZWO_API` is the address of another server.

## Every command

| | |
|---|---|
| `zwo new [template]` | starts from something that already runs |
| `zwo dev [folder]` | opens the Studio |
| `zwo check [folder]` | says what the server would say; `--fix` repairs |
| `zwo test [files]` | plays the tests; `--show`, `--update`, `--only` |
| `zwo build [folder]` | writes the package |
| `zwo login`, `zwo logout`, `zwo whoami` | this computer and your account |
| `zwo beta`, `zwo submit`, `zwo withdraw` | to the testers; to the review; out of the review |
| `zwo status`, `zwo publish` | where each version is; which one is in the gallery |
| `zwo testers`, `zwo errors`, `zwo feedback`, `zwo stats` | who tries it, what broke, what they said, how many use it |
| `zwo mcp [folder]` | for an agent |

`zwo help <command>` has the rest. `zwo game dev`, `zwo mod new` and the like mean the same.

## Working on this package

```sh
bun install        # here, and in sdk/games and sdk/mod
bun run build      # needs Go, for the check of the server
bun run types && bun test test/unit
bun run studio     # the Studio in a real browser, on every template
```

`build.mjs` puts together what comes from elsewhere in the repository: the rules of the server for the page of a game, its check as
WebAssembly, the app's own end of the line and its rooms, its pieces for mods, the two SDKs. A new kind of thing to make is one more
file in `studio/stages/`.
