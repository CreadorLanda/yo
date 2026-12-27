---
title: Your first mod
description: 'Create a chat command, run it on two simulated phones and test it on your own device.'
---

# Your first mod

A mod runs on the phone of each person who installs it. It can add a command, a message type or a screen to a chat. For a service that runs on your own server and replies to messages, [build a bot](intro.md).

## Set up the CLI

If you already have the `zwo` command, skip to the next step. To build the CLI from source, install Git, [Bun](https://bun.sh), [Node.js](https://nodejs.org/) 22 and Go 1.26 or later. Run these commands in Bash or Zsh.

```sh
git clone --depth 1 https://github.com/CreadorLanda/yo.git
cd yo
for package in mobile sdk/mod sdk/games sdk/world sdk/cli; do
  (cd "$package" && bun install --frozen-lockfile) || break
done
(cd sdk/cli && node build.mjs)
ZWO_CLI="$PWD/sdk/cli/dist/zwo.mjs"
zwo() { node "$ZWO_CLI" "$@"; }
cd ..
```

The `zwo` function is available in this terminal. In other guides, replace `npx zwo` with `zwo` to use your local build.

## Run a command in Studio

With Chrome or Edge installed, run the following command in the same terminal.

```sh
zwo new mod-command --name "Dice"
```

Studio opens two simulated phones in the same chat. Type `/dado 2d6` on one phone and check that both show the roll. Open `src/main.tsx` in your project to see how the command works.

## Choose what to build

| Goal | Guide |
| --- | --- |
| Respond to a command or a tap | [Commands and actions](creations/mods/command.mdx) |
| Show an invitation in a chat | [Custom messages](creations/mods/message.mdx) |
| Keep votes in sync across phones | [Shared state](creations/mods/shared.mdx) |
| Open a screen with a form | [Screens](creations/mods/page.mdx) and [components](creations/mods/components.mdx) |
| Draw with gestures | [Canvas](creations/mods/canvas.mdx) |

## Test and share

Run [tests](creations/mods/testing.mdx) from the project folder, review [permissions](creations/permissions.mdx) and [invite testers](creations/testers.mdx) before [publishing](creations/publishing.mdx).

See the [mod SDK reference](creations/reference/mod.md) for the available functions and the [CLI guide](creations/cli.mdx) for terminal commands.
