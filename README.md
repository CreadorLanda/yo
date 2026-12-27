# ZwoSocial 💬

> The freedom of a modded messenger, without having to trust a stranger's APK.

<img src="./assets/logo.png" alt="ZwoSocial" width="160" />

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg)](./LICENSE)
[![Commercial licence](https://img.shields.io/badge/Commercial-available-green.svg)](./LICENSING.md)
[![Version](https://img.shields.io/badge/version-1.1.0-orange)](https://github.com/CreadorLanda/yo)
[![Go](https://img.shields.io/badge/Go-1.26-blue)](https://go.dev/)
[![React Native](https://img.shields.io/badge/React%20Native-Expo%20SDK%2054-blue)](https://reactnative.dev/)

---

## Why this exists

Anyone who used GB WhatsApp, WhatsApp Plus or FM WhatsApp knows the feeling.
You could freeze your last seen. Read a message without the ticks turning blue.
Keep something the sender deleted. Lock a single conversation. Change how the
whole thing looked. Anyone who was on MSN with Messenger Plus! remembers nudges,
winks, and sounds that fired when a particular person typed your name.

The official apps could have shipped every one of those. They chose not to, and
they still choose not to. So people went and installed a modified APK from a
forum.

**And paid for it.** Those mods are closed source. You install a binary nobody
can read, from a stranger, and hand it every message you will ever send. Some
of them shipped spyware outright. Others were fine until an update was not. You
cannot check, because the source was never there to check. Messenger Plus! came
bundled with adware for years. WhatsApp bans the accounts that use the mods,
which tells you nothing about whether the mod was safe — only that it was
unauthorised.

The features were never the problem. **The deal was.** You had to choose
between an app that respected you and an app that let you do things.

ZwoSocial is that choice removed. Ghost mode, freeze last seen, anti-delete, chat lock,
themes, nudges — the features people install sketchy APKs to get — built into a
messenger whose source you can read, whose messages are encrypted on your
device, and which will never ship analytics, telemetry or tracking of any kind.

That last part is a rule, not a mood. [CONTRIBUTING.md](./CONTRIBUTING.md#security-rules)
rejects any pull request that adds one, and says so before anyone writes a line.

Not everything on that list exists yet — the [issues](https://github.com/CreadorLanda/yo/issues)
say honestly which do.

---

## What it is

A messenger where messages are encrypted on your device and the server stores
ciphertext it cannot read. Groups, channels, stories, posts and reels, voice
and video calls, lives, hangout rooms, bots, stickers, and a game to play in a
group chat.

The current version is **1.1.0** (see the [changelog](./CHANGELOG.md)), still
in closed testing. Android works end to end and is in a closed test on Google
Play. iOS builds ship to TestFlight; the iOS push path (Expo/APNs, VoIP calls
through CallKit and a notification extension) is in the code but has not been
confirmed on a device yet
([#116](https://github.com/CreadorLanda/yo/issues/116)). Both betas are
invite-only for now; ask in an issue if you want in. The app also runs in a
browser (`bun run web`) for signing in, conversations and calls, without the
camera or the local database. Some screens are
built on top of nothing real, and those are labelled
[`mock`](https://github.com/CreadorLanda/yo/labels/mock) in the issues
rather than described as finished here.

---

## Make something for it

People make mods, web games, 3D worlds, themes and filters for ZwoSocial, and bots. `npx zwo new` starts from one that already runs,
opens it on two phones on your screen, and sends it to the gallery when you say so. No server of yours, and nothing of theirs that a
person did not say yes to. [The guide](https://creadorlanda.github.io/yo/) begins with an island in 3D that takes five minutes; what an
agent has to know is in [sdk/CREATORS.md](./sdk/CREATORS.md).

---

## Quick start

Requires [Bun](https://bun.sh), [Go 1.26+](https://go.dev), and Docker.

```bash
git clone https://github.com/CreadorLanda/yo.git
cd yo

# Server: copy the env file first, then Redis (+ local Postgres), migrations, API
cd server && cp .env.example .env
make docker-up-local && make migrate-up && make dev

# Mobile: detects your LAN IP, writes mobile/.env, boots the server and Metro
cd ../mobile
bun install
bun run dev        # then: bun run android | ios | web
```

`make docker-up` starts Redis only, for when Postgres lives elsewhere.
`make help` lists the other server targets (`test`, `vet`, `fmt`, `build`,
`migrate-down`).

The app needs a development build, not Expo Go — it uses native modules
(SQLCipher, WebRTC, VisionCamera, Skia) that Expo Go does not carry.

---

## Structure

```
yo/
├── mobile/          React Native + Expo app
├── server/          Go API, WebSocket hub, push worker, migrations, deploy
├── sdk/             What others build with: the command `zwo` and its Studio, the kits for
│                    mods, games and 3D worlds, Godot, Unity, and the bot SDKs
├── mods/            Mods of the team, made with those kits
├── games/           Web games of the team
├── official-bots/   Bots ZwoSocial runs itself, built on the SDK
├── developers/      Developer portal: creations, bots and the API (Docusaurus, EN and PT)
├── docs/            Architecture, security, design system (docs/pt mirrors it)
├── scripts/         Local dev and VPS helpers
└── assets/
```

The server is one Go binary with a module per area under
`server/internal/modules/` (auth, messages, groups, channels, stories, posts,
lives, rooms, calls, bots, anon, notifications, admin and others). The team's
admin panel is a separate web app in a private repository; it talks to
`/api/admin` ([docs](./docs/tech/admin-panel.md)).

---

## Stack

| Layer | What |
|---|---|
| Mobile | React Native 0.81, Expo SDK 54, TypeScript, Reanimated, Skia, VisionCamera |
| Server | Go 1.26, Gin, pgx (hand-written SQL), golang-migrate |
| Storage | PostgreSQL, Redis |
| Local storage | SQLite (op-sqlite) with SQLCipher |
| Real time | WebSockets |
| Calls and lives | WebRTC via LiveKit |
| Push | FCM on Android; Expo push and APNs (VoIP) on iOS, not yet confirmed on a device ([#116](https://github.com/CreadorLanda/yo/issues/116)) |
| Payments | Multicaixa references through ProxyPay, for paid verification (on `dev`) |
| Languages | English and Portuguese |

---

## Security

Messages are encrypted on the device with X25519 / TweetNaCl. The server holds
ciphertext and cannot read it. Push notifications carry no readable content —
the device decrypts and builds the notification locally.

There is **no analytics, no telemetry, and no third-party tracking** anywhere in
the app. That is a rule, not a current state:
[CONTRIBUTING.md](./CONTRIBUTING.md#security-rules) rejects any pull request
that adds one.

**Stated plainly**, because a messenger that oversells its security is worse
than one that admits its limits:

- The crypto is a **custom construction**, not the Signal Protocol. No Double
  Ratchet. **No independent audit.**
- Media, link previews and message metadata sit outside the encryption scheme.
- Forward secrecy is not meaningfully implemented yet.
- Anonymous groups are not end-to-end encrypted.

The account PIN is stored on the server only as an Argon2id hash with a
pepper, and never on the phone.

See [SECURITY.md](./SECURITY.md) to report something.

---

## What works today

**Messaging** — direct and group chats, channels, replies, reactions, editing,
scheduling, disappearing messages, view-once (also for voice notes), polls,
forwarding to up to five chats, archive, pin, mute, search, blocking,
`@` mentions (including `@everyone` in groups), previewing a chat without
opening it, and messages that wait in an offline outbox until there is a
connection.

**Media** — photos, video, voice notes, documents, stickers (including
`.wastickers` import, any size, and stickers with sound), a sticker editor,
an editor with crop, draw and text, and filters that are baked into the file
rather than shown over it. Location, current or live for a set time, with
maps from OpenStreetMap.

**Groups and channels** — group settings and permissions, invite links that
expire or can be revoked, channel posts with comments and replies, and
anonymous groups where people can take part as Anonymous#N (these are not
end-to-end encrypted, and the app says so).

**Stories, posts and reels** — photo, video (up to five minutes, with
trimming), text and audio stories with music, drawing, fonts, polls,
questions and mentions; close friends and custom audiences; anonymous
posting; collaborative stories for up to ten people; stories kept on the
profile as moments. Posts on the profile are a carousel of up to ten photos
and videos, or a reel, from one camera with Post, Story, Reel and Live modes.

**Activity** — a tab for replies, mentions, and new posts and lives in
channels you follow, each also sent as a push.

**Bots** — a bot platform with a Bot API, a gateway and signed webhooks,
slash commands and interactive messages, private mode enforced by the
server, the [`@zwosocial/bot`](https://www.npmjs.com/package/@zwosocial/bot)
TypeScript SDK and a Go SDK, a [developer site](./developers), and a few
[official bots](./official-bots) (reminders, moderation, tasks).

**Calls, lives and rooms** — one to one and group, audio and video, adding
people to a call without turning the chat into a group. Lives on your own,
with guests on stage, as a voice room or sharing your screen (Android), with
audiences, moderation, comments and stats. Hangout rooms, where up to eight
people drop in and out of a chat's voice and video room.

**Games** — Truth or Dare, playable in a group.

**Account and privacy** — sign-up by SMS code with an optional verified
email, an optional account PIN asked on new devices and reset through that
verified email (recovering an account after losing the number is not built
yet), active sessions you can end from the app, a notice on
your other devices when someone signs in, per-chat lock with a code, last-seen
and photo visibility, read receipts, directional blocking, reporting a chat
with evidence you choose, and account deletion that actually deletes.

Of the mod features named at the top, **ghost mode**, **chat lock**,
**app lock** and **themes that survive a restart** now work. Ghost mode is a
two-hour session, once a day, held by the server so it ends at the same time
on every device. App lock takes a code and, where the device has one, a
fingerprint or Face ID — the code is the same one chat lock uses, and the
biometric check is the operating system's, so no face or fingerprint data is
ever stored by ZwoSocial.

**Nudges and winks** work too
([#126](https://github.com/CreadorLanda/yo/issues/126)): a nudge shakes the
other person's screen in a one-to-one chat, once every 15 seconds at most, and
a wink plays a short animation over the conversation. The winks are ZwoSocial's
own, not MSN's ([docs/features/fun.md](./docs/features/fun.md)).

Still open: anti-delete
([#123](https://github.com/CreadorLanda/yo/issues/123)). The issue says so
rather than this page pretending otherwise.

**On `dev`, not released yet** — an API for the team's admin panel (staff
roles, verification badges for people, channels and bots, platform numbers
and an audit log) and paid verification by the month, with Multicaixa
references through ProxyPay. See [docs/tech/admin-panel.md](./docs/tech/admin-panel.md).

---

## Roadmap

| Phase | Focus | State |
|---|---|---|
| 1 | Messaging core, auth, real-time, E2EE | done |
| 2 | Calls, stories, channels, lives, games | done |
| 3 | Offline outbox, themes that persist, bots, iOS, admin panel, paid verification | in progress: outbox, themes and bots are done; iOS on a device, the admin panel and paid verification are not |
| 4 | Communities, badges, AI, mini apps | planned |

Everything planned is an [issue](https://github.com/CreadorLanda/yo/issues).
What blocks a first release is labelled
[`mvp`](https://github.com/CreadorLanda/yo/labels/mvp).

---

## Contributing

Pull requests go to **`dev`**, never to `main`. Read
[CONTRIBUTING.md](./CONTRIBUTING.md) first — it covers the branch flow, the CLA
you agree to by opening a pull request, and the security rules that get code
rejected.

Start with a [`good first issue`](https://github.com/CreadorLanda/yo/labels/good%20first%20issue).
They are picked so the answer already exists somewhere in the codebase.

---

## Licence

Dual-licensed. **[AGPL-3.0](./LICENSE)** for everyone, and a **commercial
licence** for anyone who wants to keep their source closed.

The AGPL does not stop you selling ZwoSocial or building a business on it. What it
asks is that the source stays open — including when you run a modified version
as a network service, which is why this is AGPL and not GPL.

If you want to ship something closed, or take parts of ZwoSocial into a proprietary
codebase, you need the commercial licence. See
[LICENSING.md](./LICENSING.md) for how to ask.

---

## Philosophy

The mods were right about what people wanted and wrong about what it should
cost them.

ZwoSocial is not a clone of WhatsApp and not a clone of the mods. It is the argument
those mods were making — that a messenger should bend to the person using it —
carried out by someone willing to show the source.

Freedom, control and customisation. Without lying to you about what is
protected, and without asking you to install a binary you cannot read.

---

<p align="center">
  <strong>ZwoSocial</strong><br>
  <em>More than messaging.</em>
</p>
