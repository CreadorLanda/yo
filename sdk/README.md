# Building for Zwo

Two kinds of things: **creations**, which run on the phone of whoever wants them, and **bots**, which run on a computer of yours and
answer in chats. The guide for both, in English and in Portuguese, is at <https://creadorlanda.github.io/yo/>.

## Creations

Mods, web games, 3D worlds, themes and filters. No server, and nothing to install by hand:

```sh
npx zwo new
```

| | | Docs |
|---|---|---|
| The command `zwo` and the Studio | `zwo`, `create-zwo` | [cli/](cli/README.md) |
| Mods: messages, commands, pages, small games in a chat | `@zwosocial/mod` | [mod/](mod/README.md) |
| Web games, in any engine | `@zwosocial/games` | [games/](games/README.md) |
| 3D worlds with friends in them | `@zwosocial/world` | [world/](world/README.md) |
| Godot 4 | the addon `addons/zwo` | [godot/](godot/README.md) |
| Unity | `com.zwosocial.games` | [unity/](unity/README.md) |

Themes and filters are files, and need no package.

Making one with a coding agent? Give it [CREATORS.md](CREATORS.md), and the four folders of [skills/](skills): `zwo-mod`, `zwo-game`,
`zwo-fix` and `zwo-publish`. `npx zwo mcp` gives it the Studio.

The contract between the app, the server and all of these is [docs/tech/creators.md](../docs/tech/creators.md).

## Bots

A bot is a member of a chat that runs on a computer of yours, and answers. About 20 lines: the SDK does the end-to-end encryption.

| | Package | Docs |
|---|---|---|
| TypeScript (Bun, Node 22+) | `@zwosocial/bot` | [typescript/](typescript/README.md) |
| Go 1.26+ | `github.com/CreadorLanda/yo/sdk/go` | [go/](go/README.md) |

Both SDKs speak the app's protocol byte for byte and share the same store format, so a bot can move from one SDK to the other.

Writing a bot with a coding assistant? Give it [BOTS.md](BOTS.md).

The protocol, events and limits are described in [docs/tech/bots-sdk.md](../docs/tech/bots-sdk.md).
