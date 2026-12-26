# ZwoSocial bot SDKs

Write a ZwoSocial bot in about 20 lines. The SDK handles the end-to-end encryption for you.

| | Package | Docs |
|---|---|---|
| TypeScript (Bun, Node 22+) | `@zwosocial/bot` | [typescript/](typescript/README.md) |
| Go 1.26+ | `github.com/CreadorLanda/yo/sdk/go` | [go/](go/README.md) |

Both SDKs speak the app's protocol byte for byte and share the same store format, so a bot can move from one SDK to the other.

Writing a bot with a coding assistant? Give it [BOTS.md](BOTS.md).

The protocol, events and limits are described in [docs/tech/bots-sdk.md](../docs/tech/bots-sdk.md).

## Games

A web game for Zwo, in any engine: who plays, rooms with friends, boards, and the colours of whoever plays.

| | Package | Docs |
|---|---|---|
| Any engine on the web | `@zwosocial/games` | [games/](games/README.md) |
| Godot 4 | the addon `addons/zwo` | [godot/](godot/README.md) |
| Unity | `com.zwosocial.games` | [unity/](unity/README.md) |

`npx zwo new` starts from a game that is already finished, in any of them.
