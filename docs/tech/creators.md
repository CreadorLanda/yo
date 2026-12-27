# Creators: packages, gallery, rooms, mods and filters

How people from outside the team make things for Zwo, and how those things reach
a phone. This is the reference for #753 and #754. Why it is this way is in
[decision 0003](../decisions/0003-code-by-creators.md); how to make something is
in the developer portal (`developers/`).

Everything a creator makes is a **creation**. There are four kinds:

| Kind | Manifest | Runs in | Made with |
|---|---|---|---|
| `game` | `zwo-game.json`, format `zwo.game` | a closed web page | any engine that exports to the web |
| `mod` | `zwo-mod.json`, format `zwo.mod` | a sealed QuickJS, drawn by the app | TypeScript and JSX, `@zwosocial/mod` |
| `theme` | `zwo-mod.json`, `kind: "theme"` | nothing runs | a `yo.design` file and pictures |
| `filter` | `zwo-mod.json`, `kind: "filter"` | the graphics card | `filter.json`, SkSL, pictures |

Three rules hold for all of them:

1. **Nothing by default.** A creation has no network, no files, no messages, no
   contacts and no account. What it may do is a permission, said in plain words
   to whoever installs it.
2. **What was reviewed is what runs.** Every version is sealed with a signature
   the phone checks, and can be switched off everywhere.
3. **The app keeps its edges.** What is open, who made it and how to leave are
   always said by the app, never by the creation.

---

## 1. The package

A package is a folder of files with a manifest at its root. It is sent file by
file, by hash, so a second version only sends what changed.

### 1.1 Names

- **Id:** reverse domain, like `ao.exemplo.corrida`: 2 to 5 parts of `a-z`, `0-9`
  and `-`, 5 to 64 characters. The first creator to use an id owns it. Ids that
  begin with `zwo.`, `com.zwo`, `app.zwo`, `app.yo.` or `com.zwosocial` are the
  team's. The house games keep their short ids (`papagaio`, `trumuno`), which
  have no dot.
- **Release:** `major.minor.patch`, each up to 9999. One that is sent to the review
  has to be higher than all that were in the gallery. A test may repeat one.
- **Paths:** up to 8 folders deep and 200 characters; each part starts with a
  letter, a digit or `_` and has only letters, digits, `.`, `_` and `-`. No two
  paths may differ only in case.

### 1.2 Fields that every manifest has

| Field | |
|---|---|
| `format`, `version` | `"zwo.game"` or `"zwo.mod"`, and `1` |
| `id`, `release` | see above |
| `name` | up to 40 characters, the same in every language |
| `about` | `{ "pt", "en" }`, up to 80 characters each: what there is to do |
| `description` | `{ "pt", "en" }`, up to 2,000 each. Optional |
| `news` | `{ "pt", "en" }`, up to 500 each: what changed in this release. Optional |
| `category` | one of the list of its kind (1.5) |
| `tags` | up to 8 words, for the search. Optional |
| `icon` | a square PNG or WebP of 256 to 1,024 pixels |
| `screens` | up to 6 pictures for its page. Optional |
| `permissions` | see section 2 |
| `network` | up to 10 host names. Only with the permission `network` |
| `age_rating` | `4+`, `9+`, `13+` or `16+`. The gallery takes nothing above that |
| `min_app_version` | the first app that knows what it asks for. Optional |
| `locales` | `["pt", "en"]` |

### 1.3 `zwo-game.json`

```json
{
  "format": "zwo.game", "version": 1,
  "id": "ao.exemplo.corrida", "release": "1.0.0",
  "name": "Corrida de Luanda",
  "about": { "pt": "Chega primeiro à Marginal.", "en": "Be first to the Marginal." },
  "category": "racing",
  "icon": "icon.png",
  "entry": "index.html", "engine": "godot", "orientation": "landscape",
  "cover": "cover.webp",
  "players": { "min": 1, "max": 8 },
  "leaderboards": [{ "id": "best", "name": { "pt": "Melhor tempo", "en": "Best time" }, "order": "asc", "unit": "ms", "min": 10000, "max": 600000 }],
  "permissions": ["profile.basic", "rooms", "leaderboard", "storage", "share"],
  "network": [], "age_rating": "9+", "locales": ["pt", "en"]
}
```

- `engine`: `web`, `phaser`, `pixi`, `three`, `babylon`, `playcanvas`, `godot`,
  `unity`, `other`. It only tells people what it was made with.
- `orientation`: `portrait`, `landscape` or `any`.
- `cover`: one tall picture (9 by 19.5, at least 540 wide), or a pattern with
  `{hue}` and `{scheme}` for one per theme, as the house games have.
- `line`: the line the app draws over the cover, 2 to 64 points in thousandths.
  Optional: without it the app draws its own.
- `players.max`: up to 8. With `rooms` it is how many sit; others watch.
- `leaderboards`: up to 8, with ids of `a-z0-9-` up to 32 characters. `order` is
  `asc` (less is better) or `desc`. `min` and `max` say what is possible, and are both
  needed: a phone can say anything.

### 1.4 `zwo-mod.json`

```json
{
  "format": "zwo.mod", "version": 1,
  "id": "ao.exemplo.abanar", "kind": "mod", "release": "1.0.0",
  "name": "Abanar",
  "about": { "pt": "Abana a conversa toda.", "en": "Shakes the whole chat." },
  "category": "messages",
  "icon": "icon.png",
  "script": { "entry": "main.js" },
  "resources": "resources/",
  "dependencies": [
    { "module": "@zwosocial/mod/chat", "version": "1.0.0" },
    { "module": "@zwosocial/mod/ui", "version": "1.0.0" }
  ],
  "permissions": ["message.send", "chat.effects"],
  "network": [], "age_rating": "4+", "locales": ["pt", "en"], "bot": null
}
```

- `kind`: `mod` (default), `theme` or `filter`. A theme has
  `"theme": "resources/theme.yo.json"` and no script. A filter has
  `"filter": "filter.json"` and no script.
- `dependencies`: the modules it uses and the version of each it was made for.
  The CLI writes them. An app that does not have a module at that major version
  does not install the mod, and says that the app has to be updated.
- A module at major 0 is experimental: it may change from one version of the app to
  the next. A mod that uses one can go to testers and to one's own phone, with the
  warning `module.experimental`, and not to the gallery, where it is an error.
- What is at 1 stays for at least two versions of the app after we say that it goes.
- `bot`: the username of a bot of the same person that the mod works with. The
  server refuses one that is somebody else's.
- A mod has a script. A theme and a filter have none.

### 1.5 Categories

| Kind | Categories |
|---|---|
| `game` | `action`, `racing`, `puzzle`, `sports`, `cards`, `words`, `party`, `adventure`, `other` |
| `mod` | `messages`, `group`, `games`, `tools`, `fun`, `other` |
| `theme` | `minimal`, `colorful`, `dark`, `africa`, `seasonal`, `other` |
| `filter` | `color`, `retro`, `beauty`, `fun`, `background`, `seasonal`, `other` |

### 1.6 Limits

| | game | mod | theme | filter |
|---|---|---|---|---|
| Files | 2,000 | 200 | 40 | 60 |
| All of them | 120 MB | 12 MB | 12 MB | 16 MB |
| One file | 80 MB | 5 MB | 5 MB | 8 MB |
| Script | – | 1 MB | – | – |

### 1.7 The checks

One Go package, `server/internal/platform/creations`, reads manifests, applies the
limits and looks through the files. The server runs it on everything it receives.
The CLI carries the same package compiled to WebAssembly, so `zwo check` says on
a laptop exactly what the server will say.

Each finding is `{ "rule", "level", "path", "line", "message": {"pt","en"}, "fix": {"pt","en"} }`.
`level` is `error` (refused), `warning` (a reviewer sees it) or `hint`. `line` is 0
when it is about the whole file. At most 3 of one rule for each file, and 200 in all.

In the compiled package (`server/cmd/creations-wasm`), `zwoCheck(kind | null, files,
{ team?, public? })` answers the JSON of `{ kind, manifest, hash, size, files, findings }`,
`zwoFormats()` the constants of this section, and `zwoPage(path, html | null, { dir,
apps, network, probe, more })` the headers and the page as the server hands them out
(5.1). Each file is `{ path, size, sha256?, read() }`.

### 1.8 What it is held to while it runs

Nothing is refused for being slow, but whoever makes it, whoever tests it and whoever
reviews it are told the same, by the same numbers (`mobile/data/creations/frames.ts`):

| | Can be felt | Hard to use |
|---|---|---|
| Frames a second of a game, three seconds in a row | below 50 | below 30 |
| Until the first picture | over 5 s | over 12 s |
| Memory of a page, where the browser tells it | over 256 MB | over 512 MB |
| Memory of a mod, of its 32 MB | over 22 MB | over 28 MB |
| Time a mod works, of all the time there is | over 35% | over 70% |

---

## 2. Permissions

| Permission | Kinds | What it gives | When the person is asked |
|---|---|---|---|
| `profile.basic` | game, mod | first name, picture and an id made for this creation alone | on the first opening |
| `storage` / `storage.local` | game, mod | a space of its own (section 5.4, 7.6) | told, not asked |
| `share` | game | ask to put a card in the chat; the person sends it | each time |
| `rooms` | game | play with others (section 6) | when it first joins a room |
| `leaderboard` | game | send results to the group's board | on the first opening |
| `network` | game, mod | only the hosts in `network`, over https | on the first opening, with the list |
| `chat.context` | mod | name of the open chat and the names of its members | first use in each chat |
| `message.send` | mod | send to the open chat, marked "via <mod>", and share a state with it (7.4) | first use in each chat |
| `message.selected` | mod | the one message the person touched, when they pick the mod's action on it | the touch is the answer |
| `message.compose` | mod | the person's own words, before they are sent | on installing, with a warning |
| `chat.effects` | mod | effects and sounds over the chat | on installing |
| `app.screens` | mod | screens and a place in the list of mods | on installing |
| `media.camera`, `media.mic`, `location` | mod | one photo, one recording, one position | every time, in a sheet of the app |

Nobody can ask for `chat.read` in this version: the checks refuse it. Reading a
chat will need what section 3.7 of #753 says, and never together with `network`.

A new version that asks for more does not run until the person has seen what is
new and said yes. Until then the old version goes on.

---

## 3. The seal

When a version is approved, or let into a beta, the server writes a **seal** and
signs it.

```json
{
  "format": "zwo.seal", "version": 1,
  "id": "ao.exemplo.corrida", "kind": "game", "release": "1.2.0", "build": "0b1f…uuid",
  "channel": "public", "creator": "exemplo",
  "hash": "<sha-256 of the tree, 64 hex>", "size": 5242880,
  "permissions": ["rooms"], "network": [], "age_rating": "9+",
  "files": { "index.html": ["<sha-256>", 812] },
  "sealed_at": "2026-12-25T20:00:00Z", "expires_at": null
}
```

- `channel` is `public`, `beta` or `dev`. A `beta` has `expires_at`, 90 days on.
- The **tree hash** is SHA-256 of one line for each file, in byte order of the
  path: `path NUL size NUL sha256 LF`.
- What travels is the text of the seal as it was signed. The signature is Ed25519
  over `"zwo.seal.v1\n"` followed by that text. `key` is the first 8 hex digits of
  SHA-256 of the public key.
- The app checks the signature, that the tree hash is the one of `files`, that the
  id is the one it asked for, that `expires_at` has not passed, and, for each file
  it keeps, its hash. For a game it checks that the address of the page has the
  hash of the seal in it.
- **Keys.** The server signs with `CREATIONS_SIGNING_KEY` (32 bytes, base64). The
  public ones are built into the app with `EXPO_PUBLIC_CREATION_KEYS` (one or
  more, separated by commas), so that a server that was broken into cannot change
  them. Without it, only a development build trusts what
  `GET /api/creations/keys` says; a store build then runs only the house games.

  `GET /api/creations/keys` → `{ "keys": ["<base64>"] }`: the one it signs with, and
  the ones before it (`CREATIONS_OLD_KEYS`). What those signed is signed again with
  the new one: the text stays, and `signature` and `key` change.

**Switching off.** `GET /api/creations/revoked` is public, small and signed the
same way (`"zwo.revoked.v1\n"`). It answers `{ "list", "signature", "key" }`, where
`list` is the text that was signed: `{ "seq", "at", "items": [{ "id", "build": "…" | "*", "reason" }] }`.
A test that its creator took back is on it too, with the reason `withdrawn`, until the
end of its seal: the last 50 of each creator. The team cannot give that word as a reason.
The app fetches it when it starts and every 6 hours, keeps the last one, never
goes back to a lower `seq`, and stops whatever is on it. Nothing about what is
installed is sent. An app that is open hears of a change at once: the socket event
`creations.revoked` has the same three fields, or none of them when the list is long, and
then the app asks for it at some moment of the next minute.

---

## 4. The server

Module `server/internal/modules/creators`. Files are kept by hash in
`PACKAGES_DIR` (`server/internal/platform/packstore`), outside the media of
people, with a compressed copy beside each one that gets smaller.

Who calls: **P** a person (`Authorization: Bearer`), **C** a creator, either as a
person or from the command line (`Authorization: Creator zwc_…`), **S** staff,
**–** anyone.

What went wrong is `{ "error": "<one word>" }`, with what there is to know to put it
right beside it. What is somebody else's answers `404 not_found`, as what never was.
With no key to sign with, all of this answers `503 creations_off`, and only the house
games go on.

### 4.1 Creators

| | | |
|---|---|---|
| P | `GET /api/creators/me` | `{ "creator": Creator \| null, "open": bool, "terms": 1 }`. `open` is false while only invited people may become creators |
| P | `POST /api/creators/me` | `{ handle, name, about?, site?, terms: 1 }` → 201. `handle`: 3 to 30 of `a-z0-9-` |
| P | `PATCH /api/creators/me` | `{ name?, about?, site?, avatar_media_id? }` |
| P | `GET /api/creators/by/:handle` | `{ creator, items: Item[] }`, with what is published |
| P | `PUT`, `DELETE /api/creators/by/:handle/block` | hides everything of theirs |

`Creator` is `{ handle, name, about, site, avatar, verified, created_at }`, and for whoever
it is about also `strikes`, `closed` and `closed_reason?`. Nobody else is told which
account it is: not by the picture, which cannot be the one of the account, nor by a bot
that a creation names. `avatar` is an address of the media routes. `GET …/by/:handle` says
`blocked` as well. The handle does not change: it is in every seal. The handle and the
ids of whoever leaves are nobody's again.

Errors: `403 creators_not_open`, `409 already_creator`, `400 invalid_handle`, `409
handle_taken`, `409 terms_changed`, `400 invalid_avatar`, `403 not_creator`, `403
creator_closed`.

### 4.2 Signing in from a computer

| | | |
|---|---|---|
| – | `POST /api/creators/login` | `{ name }` → `{ code: "K7QD-93FM", secret, link, expires_in: 600, interval: 2 }` |
| – | `POST /api/creators/login/poll` | `{ secret }` → `202 {}` while waiting, `200 { token, creator }`, `403 denied`, `410 expired` |
| P | `GET /api/creators/login/:code` | `{ name, asked_at, same_network }`: what is asking, and whether it does from the network that this phone is in |
| P | `POST /api/creators/login/:code` | `{ allow }` → 204 |
| P | `GET /api/creators/computers`, `DELETE …/:id` | `{ items: [{ id, name, created_at, last_used_at }] }`, the ones that are signed in |
| C | `GET`, `DELETE /api/creators/computers/this` | who this computer is signed in as, `{ creator, computer }`; signing it out |

The token is `zwc_` and 43 characters, only its hash is kept, and it opens nothing
but the routes marked **C**. A code dies with five wrong tries or after ten minutes,
and an address may ask for 20 in that time. Up to 20 computers for each creator.

### 4.3 Sending a version

| | | |
|---|---|---|
| C | `POST /api/creators/uploads` | `{ channel: "public" \| "beta" \| "dev", files: [{ path, sha256, size }], notes?, session? }` → `201 { id, missing: [sha256], block: 8388608 }` |
| C | `PUT /api/creators/uploads/:id/files/:sha256?offset=N` | raw bytes, up to a block. `200 { received, size }`; a wrong offset is `409 { error: "offset", received }` |
| C | `POST /api/creators/uploads/:id/complete` | `200 { version: Version, findings: Finding[] }`, or `422 { error: "refused", findings }` |

`missing` leaves out what this creator already sent and what anybody can fetch. Blocks
go as `application/octet-stream` (`415 octet_stream` if not). A file whose bytes are not
what its hash says is `422 hash`: they are thrown away and it begins again at 0. More than
was said is `413 too_much`. `complete` before everything is there is `409 { error:
"incomplete", missing }`, and at the same time as another one `409 busy`. It may be tried
again until it passes, for a day. Other answers: `409 { error: "release_too_low", last }`,
where `last` is the last one that was in the gallery or the one that waits for the review,
`409 id_taken`, `409 kind_changed`, `409 switched_off`, `409 too_many` (30 versions a day, 100
creations), `507 storage_full`. A creator may be
sending 24 blocks at once (`429 rate_limited`, with `Retry-After`). Up to 5 uploads at a time: a sixth takes the place of the
oldest.

`public` puts the version in the queue of the review. `beta` lets it out to the
testers at once. `dev` is for one session (4.6).

### 4.4 What a creator sees and does

| | | |
|---|---|---|
| C | `GET /api/creators/creations` | `{ items: Mine[] }` |
| C | `GET /api/creators/creations/:id` | `Mine` with `versions`, `counts`, `testers`, `errors`, `feedback` totals |
| C | `POST /api/creators/versions/:build/withdraw` | takes it out of the queue |
| C | `POST /api/creators/versions/:build/publish` | for one that was approved: at once, also to go back to an older one. `410 files_gone` for one from before the last ten, a week after another took its place |
| C | `GET`, `POST /api/creators/answers` | what a creator says back to the team, when something was refused, switched off, or their account closed. `POST` `{ creation?, build?, text }`, `text` of 10 to 1,000 letters, → 204. `creation` has to be theirs, also when it is off. `GET` → `{ items: [{ id, creation?, build?, name?, release?, text, created_at, closed_at, answer? }] }`, the newest first, up to 50. Only from the app, and the one pair of routes here that a closed account still has. Up to 3 waiting at once (`409 too_many`) and 5 a day (`429 rate_limited`). What is not theirs is `404`, and `build` needs `creation`. It is kept until a year after the answer, or until the account goes |
| C | `POST /api/creators/creations/:id/listed` | `{ listed: bool }`: out of the gallery, without switching it off |
| C | `GET`, `POST /api/creators/creations/:id/testers`, `DELETE …/:user_id` | `POST { username }` invites. Up to 100 testers for each creation |
| C | `POST /api/creators/creations/:id/invites`, `GET`, `DELETE …/:code` | `{ uses?, days? }` → `{ code, link, uses, expires_at }` |
| C | `GET /api/creators/creations/:id/errors`, `GET …/feedback`, `GET …/stats?days=30` | see 4.7 |
| C | `GET …/feedback/:id/picture` | the picture of a comment |

`Mine` is `{ id, kind, name, listed, featured, off, off_reason?, item: Item | null, versions:
Version[], counts: { users, testers, invited, errors, feedback }, created_at }`. `Version` is
`{ build, creation, kind, channel, release, state, hash, size, permissions, network, age_rating,
notes?, reason?, findings, created_at, decided_at, published_at, expires_at, kept }`: `reason` is
what the reviewer said, and `kept` is false once its files are gone.

The state of a version: `review` → `public`, or `refused` or `withdrawn`. One that was
there before is `replaced`. `testing` is one that is out to testers, and then `expired`.
`off` is revoked. `approved` is one that was approved after a later one was already in the
gallery: its creator publishes it if they want to. Whatever is approved while it is the
latest is published at once.

A first version, and every version that asks for more permissions or hosts, is
looked at by a person. So is one with another name or bot, for another age than
before, or with something to look at that was not there (a new `warning`); and every one
that comes after the team said no to this creation, refusing a version or switching one
off, until it says yes again. In that time its creator goes back only to a version that a
person saw (`409 wrong_state` for another). A version that asks for nothing new, of a
creator with no strikes and an approved version, is published after the automatic checks
and put in the list for a sample to be reviewed afterwards. More is always more than what a person saw, and more than what the people
who have it said yes to.

### 4.5 The gallery

| | | |
|---|---|---|
| P | `GET /api/creations/home` | `{ open, sections: [{ id, title: {pt,en}, kind?, items }] }` |
| P | `GET /api/creations?kind=&category=&q=&sort=used\|new&before=&limit=` | `{ items: Item[], next }` |
| P | `GET /api/creations/:id` | `Creation`: the item, with `description`, `news`, `tags`, `screens`, `permissions`, `network`, `bot?`, `engine?`, `players?`, `leaderboards?`, `min_app_version?`, `versions` (`[{ release, published_at, news }]`), `seal`, `signature`, `key`, `url`, `url_closed?`, and what this person did (`favorite`, `blocked`) |
| P | `GET /api/creations/:id?build=` | the same for one version: one that was in the gallery, that this person tests, or of a session of theirs. It is for a table that began with it (6), and `404` once it was switched off |
| P | `POST /api/creations/:id/installs` | 204. Told once, when the person says yes. It adds one to a number. No table says who: so that a person counts once, a hash made with a key of the server, which says neither who nor what it is of, is remembered for 30 days |
| P | `PUT`, `DELETE /api/creations/:id/favorite`; `GET /api/creations/favorites` | |
| P | `PUT`, `DELETE /api/creations/:id/block`; `GET /api/creations/blocked` | |
| P | `POST /api/creations/:id/reports` | `{ reason: "privacy" \| "unsafe" \| "sexual" \| "hate" \| "spam" \| "copy" \| "broken" \| "other", note? }`. Telling it again changes what was said. From somebody who tests it, it is about the version they have, also when it was never in the gallery |
| P | `POST /api/creations/:id/errors` | `{ build, device, errors }` as in 4.7: only when the person touches "Send to whoever made it", and it says nothing of who |
| – | `GET /api/creations/revoked`, `GET /api/creations/keys` | section 3 |
| – | `GET /m/:id/:hash/*path` | a file of a mod, theme or filter: cached for ever |
| – | `GET /g/:id/:hash/*path` | a file of a game, with the rules of section 5.1 |
| – | `GET /z`, `/z/:id`, `/z/@:handle`, `/z/index.json` | the public index and pages, with universal links (Apple 4.7.4) |
| – | `GET /z/:id/picture` | the picture of one of them, for its page |
| – | `GET /z/login/:code`, `/z/dev/:session`, `/z/test/:code` | pages that only open the app, and look nothing up |

`Item` is `{ id, kind, name, about, category, release, age_rating, icon, cover?, design?, line?, creator: { handle, name, verified, avatar? }, users, size, updated_at, house? }`.
Addresses may begin with `/`: they are then on the host that was asked. `design` is the file of a
theme, for it to show itself. `cover` of anything but a game is the first of its `screens`. `url` is the folder of the files, and `url_closed` the same game
with no way to the sites in `network`, for whoever does not let it talk to them. A list goes on
from `next`, which goes back as `before`.

While the gallery is closed (`CREATIONS_OPEN=false`), `open` is false and the
gallery answers only to people in the pilot: creators, testers and staff.

### 4.6 Trying it before it is sent

A **session** ties a folder on a computer to the phone of the same person.

| | | |
|---|---|---|
| C | `POST /api/creators/dev` | `{ kind, name }` → `{ session, link, expires_at }`. A day, and 3 open at most |
| C | `GET /api/creators/dev` | `{ items: [{ session, kind, name, turn, created_at, expires_at }] }`, the open ones |
| C | an upload with `channel: "dev"`, `session` | each `complete` is one more `turn` of the session; the phone hears it as `creators.dev` `{ session, turn, kind, name }`, and `{ session, closed: true }` at the end |
| P | `GET /api/creators/dev/:session` | `{ session, kind, name, turn, expires_at, seal, signature, key, url, url_closed?, manifest, findings }`. Only to the account that opened it. `manifest` is null and there is no seal before the first turn |
| P | `POST /api/creators/dev/:session/log` | `{ lines: [...] }`, up to 200 lines and 64 KB |
| C | `GET /api/creators/dev/:session/events` | server-sent events: `log`, `turn`, `seen` (a phone opened it), `closed`. `Last-Event-ID` goes on from there, over the last 400 or 512 KB. Up to 8 may listen to one (`409 too_many`) |
| C, P | `DELETE /api/creators/dev/:session` | |

A line is what the probe says (5.1): `{ type: "log", level, text, stack?, at? }`, where `level` is
`debug`, `log`, `info`, `warn` or `error`, or `{ type: "frames", fps, worst, long, memory?, at? }`.
What moves a cursor or colours a terminal is taken out of it. It is passed on and kept nowhere.

Nobody else can open it: a code that somebody sends you runs nothing on your
phone, and its table (6.6) has nobody else at it. Trying something gives nobody its id, and one that is somebody else's is `409
id_taken` here too.

### 4.7 Testers

| | | |
|---|---|---|
| P | `GET /api/testing` | `{ items: [{ creation: Item, version, build, expires_at, state: "invited" \| "in", notes? }] }`. `notes` is what its creator asks of whoever tries it: the notes of the upload |
| P | `GET /api/testing/invites/:code` | `{ creation: Item, sees: ["name", "version", "runs", "errors"], in, expires_at, notes? }`: what it is, whose, and what its creator will see |
| P | `POST /api/testing/invites/:code`, `POST /api/testing/:id/accept` | → 204 |
| P | `DELETE /api/testing/:id` | leaves. The phones of whoever is out of a test, because they left, were taken out or its creator is gone, hear `testing.over` `{ creation }` on the socket. One that was not open gets `404 not_found` for that test. The app then takes it off the phone: the seal still holds |
| P | `GET /api/testing/:id` | like `GET /api/creations/:id`, with the seal of the test version, `build`, `state`, `expires_at` and `notes?`. Without seal and `url` before a yes |
| P | `POST /api/testing/:id/feedback` | multipart: `text` up to 1,000, `picture?` up to 2 MB and 16 megapixels, `build`, `device` |
| P | `POST /api/testing/:id/reports` | `{ build, device: { model, os, app }, opened, seconds, fps?, errors: [{ message, stack, count }] }` |

Whoever accepts is told, before saying yes, that the creator will see their name,
the version they have, how it ran and its errors. That is the only place where a
creator learns who uses something. **For everybody else a creator sees one
number: how many people said yes to it.** An error in a public version is sent
only when the person touches "Send to whoever made it".

What the creator gets: `testers` → `{ items: [{ user_id, username, name, avatar, state, release?,
opened, seconds, fps, device?, last_seen_at, created_at }] }`; `errors` → `{ items: [{ id, release,
build, channel, message, stack, device, count, first_at, last_at }], next }`, where the same error of
a version is one; `feedback` → `{ items: [{ id, user_id, username, name, release, build, text, picture?,
device, created_at }], next }`; `stats` → `{ users, testers, versions: [{ build, release, testers, opened,
seconds, fps, errors }], days: [{ day, testers, opened, seconds }] }`, all but `users` of testers alone.
`username` is empty for whoever does not show theirs to people they do not know; `user_id` is what
names a tester. Whoever leaves a test takes how it ran for them. `device` in the multipart is the JSON of the
same three fields. Where a store does not want tests they answer `403 testing_off`
(`CREATIONS_BETA`), but for leaving one.

### 4.8 The review

Under `/api/admin`, for staff (`RequireStaff`). Moderators read; admins decide.

| | |
|---|---|
| `GET /admin/creations/queue?state=review\|sample` | what is waiting, the oldest first: `{ items, total, next }`, where each is a `Version` with `item: Item`, `creator`, `first` and `why` (`first`, `more`, `strikes` or `sample`) |
| `GET /admin/creations/versions/:build` | `{ version: Version, manifest, findings, creator, seal, signature, key, url, url_closed?, previous: Version \| null, changes: { files, permissions, network: { added, changed, removed }, fields: [{ field, before, after }] }, reports, featured }`: the seal is for a test and good for a day, `previous` is the last one that was in the gallery, and `fields` is what people read |
| `POST /admin/creations/versions/:build/decision` | `{ approve, reason, checklist: { … } }`. Refusing needs a reason, which the creator reads |
| `POST /admin/creations/:id/off` | `{ build?, reason }`: goes on the list of section 3 |
| `POST /admin/creations/:id/featured` | `{ featured }` |
| `GET /admin/creations/reports?state=open\|closed` | `{ items: [{ id, creation, kind, name, build, release, off, gone, item: Item \| null, creator \| null, others, reporter, reason, note, outcome, answer, created_at, closed_at }], total, next }`. `others`: how many more open ones there are about the same thing |
| `POST /admin/creations/reports/:report/close` | `{ outcome: "nothing" \| "off" \| "strike", note }`. Switching it off answers the other open ones too |
| `GET /admin/creations/answers?state=open\|closed` | what creators say back, the oldest first while open: `{ items: [{ id, creation?, build?, kind?, name?, release?, off, item: Item \| null, creator, text, created_at, closed_at, answer? }], total, next }` |
| `POST /admin/creations/answers/:id/close` | `{ note }` of up to 500 letters, which is needed, and which the creator reads. They get the notice `creator.answered` with the id of the creation, `creator_answered` in the Activity. `409 wrong_state` for one that was answered |
| `POST /admin/creators/:id/strike`, `…/close`, `…/open` | the third strike closes the account and switches off what it made |
| `POST /admin/creations/:id/on` | `{ build? }`: takes it off that list. What was off by itself stays off, and what has no files any more does not go back to the gallery |
| `GET /admin/creators?q=` | the accounts, with their strikes |
| `GET`, `POST /admin/creators/guests`, `DELETE …/:user_id` | who may become a creator while that is not for everybody |

A refused `sample` was in the gallery already, so it goes on the list of section 3. Nobody
decides about what is their own, but an owner: `403 forbidden` in every route here that
changes something, and in the reports about it `reporter` is empty for them. Every change is in
the record of the panel. What is off with all of its creation comes back only with all of it, and
what went off with an account only with the account: `409 wrong_state`. What the team switches off
while the account is closed stays off when it opens.
When a creator deletes their account, phones still have what they made. The team can switch it off
and on by its id (without `build`), and people can go on telling of it: such a report has
`gone: true`, no `item` and no `creator`, and cannot be answered with a strike.
The lists go on from `next`, as `before`, or by `limit` and `offset`. `creator` here also has
`id`, `strikes`, `closed_at` and `closed_reason?`. `checklist` is up to 40 names, each `true` or
`false`, and is kept with the decision.

---

## 5. Web games

### 5.1 The closed page

What a page of a game may do comes with each of its files, from
`server/internal/modules/webgames/closed/` (decision 0003, section 3). For a
creation, the hosts of its `network` are added to `connect-src`, as `https:` and
`wss:`. Files that are not pages, scripts, styles or data for them are sent so that
opening one by itself runs nothing.

The address is `/g/<id>/<tree hash>-<rules>/`, where `rules` changes when a rule
does.

What a creator made opens inside the app and nowhere else: the first thing in each of
its pages (`inside.js`) looks for the app around it, and in a plain browser shows a line
that says so and runs nothing. A page under test is on our address before anybody looked
at it, and a link to it is not to pass for one of ours.

A page has no origin, so to a browser its own scripts are somebody else's, and an
error in one of them is told as "Script error." and nothing more. So each
`<script src>` goes out with `crossorigin`, which our files allow: what breaks then
has words and a line, for the probe, the SDK and whoever is testing.

Scripts written in a page run too, up to 40 of them, by their hash in the policy: what
engines export has them. Files that engines compress themselves (`.wasm.br`, `.data.gz`) go
out with their `Content-Encoding`.

A test version also gets `probe.js` before its first line: it passes on what the
game writes to the console, its errors and how many frames it draws.

### 5.2 The line

A game and the app talk in JSON over one line: a `MessagePort` in a browser,
`ReactNativeWebView.postMessage` and `window.zwoHear` on a phone. The app's end is
`mobile/data/web-games/bridge.ts`; the game's is `sdk/games`. The version of the
line is 1, and it only grows: what a side does not know it leaves alone.

| Who | Message | |
|---|---|---|
| game | `{ zwo: "here", v: 1, sdk? }` | ready to listen |
| app | `{ zwo: "hello", hello }` | theme, insets, name, language, calm, `letters`, `caps`, `store`, `start` |
| game | `{ type: "painted" }`, `{ type: "alive" }` | the first picture is there; still going, once a second |
| game | `{ type: "progress", done }` | how much has loaded, 0 to 1 |
| game | `{ type: "haptic", kind }` | `light`, `firm`, `win` |
| game | `{ type: "store", key, value }` | keep it (5.4) |
| game | `{ type: "exit" }` | the person asked, inside the game, to leave |
| game | `{ type: "error", message, stack }` | something broke |
| app | `{ say: "pause" \| "resume" }`, `{ say: "theme", hello }` | |
| app | `{ say: "look", look }` | the person made their character anew while the game was open. Only to a game that asked `player` with `look: true` |
| app | `{ say: "back" }` | only to the mirror (`games/espelho`): the person went back, and there is something to undo |
| both | `{ id, type: "ask", what, … }` → `{ id, value }` or `{ id, error }` | see below |
| app | `{ room: RoomEvent[] }` | section 6 |

| `what` | Asked with | Answered with |
|---|---|---|
| `player` | `look?` | `{ id, name, avatar?, look? }` (5.3). A game asks with `look: true` when it draws people |
| `share` | `card` | `true` when it was sent |
| `invite` | | `true` when somebody was invited |
| `score` | `score`, `board?` | `{ best, rank? }` (5.5) |
| `scores` | `board?`, `scope?`, `limit?` | `[{ rank, name, score, me }]`, best first |
| `join` | | `true`, and before or after it `["here", …]` (6.2). `false` when the person said no |
| `leave` | | anything. The game takes the room to be over when it asks |

What cannot be done is answered with `{ id, error }`, where `error` is one word for
whoever makes the game, like `offline`. `hello.caps` lists the `what`s that this app
knows and this game was allowed. An app that does not send `caps` is from before
rooms: it is only asked `{ id, type: "share", card }`.

`hello.letters` is how big the person likes letters, 1 being normal. `hello.start` is
`{ from?, data?, room? }`: `room` is `true` when the game was opened from a table where
people already are, and then it asks to `join` by itself, without a button first.

A message is up to 80 KB; a game may send 120 at once and 40 a second after that
(messages to a room are counted apart, 6.5).

The SDK does by itself what a game would forget: it says `alive` from `ready()` on,
and `painted` one second after `ready()` if the game never said it. A game that said
`progress` below 1 is still loading, and that second begins when it says 1.

### 5.3 Who plays

`player` answers `{ id, name, avatar }`. The id is the first 20 characters of
base32(SHA-256(`"zwo.player\n" + creation id + "\n" + user id`)): the same person
has the same one each time and for everybody in the room, another one in each
game, and it does not lead to the account by itself. Somebody who took the id of an account out of
their own app (it is there for the people they share a chat with) could check whether it is the same
one; making that impossible would take asking the server for each person, and telling it who plays what.
The picture is a small JPEG in the
message itself, never an address. Without `profile.basic` the name is "Player" and
there is no picture. base32 is in capitals, `A` to `Z` and `2` to `7`.

`look` is the character of the person, the same one in the 3D games: a short text that
[worlds.md](worlds.md), 5.1 describes. They make it in the app, in front of a mirror, and it is
kept in their account and on their phone. Who has made none is the one that comes out of
their account, and the game is not told which of the two it is. It goes with `profile.basic`, and only to a
game that asked `player` with `look: true`: until then neither the answer nor the people of a room have one.
No game can change it.

The sheet of the first time says it, shows their face beside the name and has a switch for it, as for the
picture. With the switch off, or under a name made up for one game, the game gets a look that is only of that game:
the same each time, another one in the next, and out of something that the game does not know, so that it cannot tell.
Somebody who said yes to a game before this was asked is as they are with the picture, and a line over the game tells
them once, with the way not to show it. The first time of all that a game asks, a line says that they have one and
where to change it, and never again.

`@zwosocial/games` gives it with `zwo.player({ look: true })` and as `look` of each person in a room, and says
`zwo.on('look')` when it is another one, and `person` in a room when a name, a picture or a look came late or changed.
Godot has `Zwo.player(true)`, `look_changed` and `person_changed`, and Unity `PlayerAsync(true)`, `OnLookChanged` and
`OnPersonChanged`.

In a room each phone says, sealed like the moves, its own person's name for this game,
their `look` and whether the picture may be shown, and nothing of anybody else's. A look that is not one is
taken for none. In a live whoever watches can read the look, as they can the name (6.1). The picture is made by the
phone that shows it, from the one that the server lets its person see: whoever shows theirs to
contacts alone shows it to nobody else through a game. Until a phone has said it, the person
is "Player" to a creator's game, and has their first name in one of ours. It says it again when it
changes: a yes in the middle of a call, another name, or another look.

### 5.4 Progress

`storage` keeps up to 64 KB for each game and account. It lives on the phone and,
when the person is on line, on the server too, so that another phone goes on from
there: `GET` and `PUT /api/creations/:id/save`, `{ data, turn }`. The higher `turn`
wins: a lower one, or another one with the same, is `409 { error: "older", data, turn }` with
the one that stays. Without anything kept, `data` is null and `turn` 0. A phone remembers the `turn`
that the server last agreed to and which names changed on it since, and sends that `turn` and one more,
however long it had no network and however much it wrote meanwhile. On `409` it takes what is there, puts on
top of it only the names that changed on this phone, and sends that. It is kept encrypted on
disk, but it is not end-to-end encrypted, and the docs say so. Whose it is and of which game is
written as hashes. It goes after two years without opening the game. Taking a game off one phone
wipes it there and nowhere else; "Empty" wipes it everywhere. A version under test keeps what it keeps
apart, on that phone alone: it begins with a copy of what the person had, and a test that breaks it breaks
nothing else. What is new in a version
under test works for whoever tests it, here and on the boards.

### 5.5 Boards

`POST /api/creations/:id/scores` `{ board, score, chat_id? }` and
`GET …/scores?board=&scope=chat|friends|all&chat_id=`. The manifest says which way
is better and what is possible; anything outside is refused, and a result that is
outside for whoever reads is not on their board. The board of a chat is seen by who is in
it, whatever they chose. A result that was played from there is also the best one of that
person anywhere: with `friends`, whoever has an accepted chat of two with them sees it, a
group in common is not enough; with `all`, everybody, if they chose that. "Who sees me in
rankings" is that choice: friends, everyone or nobody.
A phone can lie, and the board says "as told by each phone".

The first answers `{ best, rank, new }`: the best one of this person, in the chat if there is
one, and their place there. The second, `{ board, scope, rows: [{ rank, user_id, name, username,
avatar, score, me, at }], me, shown }`, with `username` as in 4.7, up to 100 rows, the row of whoever asks even when it
is further down, and to whom they are shown (`friends`, `everyone` or `nobody`, the choice of
the games of the tables). `board` may be left out where there is one, and only there: with more of them it is refused
with `no_board`, in the app and in the Studio. What cannot be is `422
impossible_score`, and a game that did not ask for boards gets `403 not_asked_for`.

---

## 6. Rooms

A room is a table of the `play` module whose game is `web:<id>`. Seats, invites,
who may come in, people who watch, blocks and reports are the same as for the
house games. The table keeps the build it began with, so that a new release does
not change the page under people who are playing.

### 6.1 Where the moves go

Through LiveKit, on our own server, and never through the API:

- for a table of its own, a data room named `game:<table id>`:
  `GET /api/play/tables/:id/wire` → `{ url, token, room, seat }`. Whoever has a seat
  may send; whoever watches only receives, which LiveKit enforces, and the right follows
  the seat (`PUT /api/play/tables/:id/seat`);
- in a call or a live, the room that is already open, under the topic `zwo.game`, and then
  `/wire` answers `{ place, seat }`.

Each packet is sealed with the key of the table (`nacl.secretbox`), which the
server never has. Each sender seals with a key made from it for them alone, under a number
that only goes up, so that nothing can be sent again or passed off as somebody else's. The
phone that opens the table makes the key. Whoever holds it with the lowest seat sends it to
each one who arrives, sealed to them with the same sessions as messages
(`encryptForPeerOrFail`), under the topic `zwo.key`: `{ t: "key", box }` to one, and
`{ t: "gave", to, kid }` to all. A phone with a seat that has none after a moment asks with
`{ t: "none" }`. A box that is not sealed is nobody's.

A key says for which version of the table it was made: in the box go `key`, `gen` (the `version` of the
table) and `has` (who has it already), and `kid` is made from the first two. When somebody leaves the table
for good, and not only the network, whoever holds the lowest seat makes a new one, and what is said after
that does not open with the last. Of several keys the one with the higher `gen` stays, and of two with the
same the one with the lower `kid`, on every phone and in whatever order they came. A `gen` that the table
has not reached waits until it does. A phone holds up to six to open with, and a better one always goes in.
It opens one box at a time from each person, and after one that was of no use it takes longer to look at the next.

In a live the moves are as public as the live, everybody has the key, and the table says so.

### 6.2 What a game gets

```ts
const room = await zwo.rooms.join();       // null when the person said no
room.me; room.players; room.watchers; room.host; room.isHost;
room.on('join' | 'leave' | 'away' | 'seat' | 'person' | 'host' | 'message' | 'state' | 'player' | 'turn' | 'back' | 'end', …);
room.send(data, { to?, fast? });           // fast: may be lost, never waits
room.set('round', 3); room.get('round');   // the same for everybody
room.me.set('x', 12); player.get('x');     // of one player, seen by all
room.smooth(player, 'x');                  // the same, going from one value to the next
room.turns();                              // whose turn it is, and next()
room.time();                               // the same clock for everybody
room.random(name?);                        // the same numbers for everybody
```

Between the app and the game, all of it goes in batches, at most one for each
frame. From the app, `{ room: [ … ] }`:

| | |
|---|---|
| `["here", { seat, me, people, host, state, mine, seed, clock }]` | all of it, on joining and after falling. `people`: `[{ id, name, avatar?, look?, seat }]`, where `seat` is `null` for whoever watches; `state`: `{ key: value }`; `mine`: `{ player: { key: value } }`; `clock`: the time of the room now, in ms |
| `["in", person]`, `["out", id, fell?]`, `["seat", id, seat]`, `["host", id]` | who is there. `in` comes again when only the name, the picture or the look changed, and `host` is `null` while nobody who plays is there, and at once for a phone that lost the network, if anybody else plays: by then the others have another one (6.4). `fell` is `true` when it is only their network and their seat is kept (6.4): `in` when they are back, or `out` without it when they are gone |
| `["msg", id, data]` | somebody sent this |
| `["set", key, value, id]`, `["mine", id, key, value]` | without a value, it was taken out |
| `["clock", time]` | the time of the room now: when the clock of this phone went off it, and a few times in the first ten seconds after `here`, for a game that was busy opening when it came |
| `["back", { missed }]` | here again (6.4) |
| `["slow"]` | something was dropped for being too much |
| `["end", why]` | `left`, `closed`, `removed` or `lost` |

From the game, `{ type: "room", do: [ … ] }`:

| | |
|---|---|
| `["msg", data, { to?, fast? }]` | `to`: ids |
| `["set", key, value]`, `["mine", key, value]` | without a value, it is taken out |

A game sees what it sets at once. When it crossed on the way with something that
somebody else set under the same name, the app says which of the two stands: a `set`
with this phone's own id if it is its own. `avatar` is always a `data:` address.
`room.turns()` keeps whose turn it is in the state of the room, under the key `turn`.

`here` may come more than once: each time the game asks to `join`, after a fall, and when
something that the game did was lost on the way to the app. It is always all of it. Whoever fell is
in its `people` too, and `["out", id, true]` follows for each.

### 6.3 Who decides

The **host** is whoever sits in the lowest seat that is present. It is not a role
the game has to think about: `room.set` works for anybody, and the last one written
wins. A game that needs one referee lets `room.isHost` run it. When the host
leaves, the next seat becomes the host, everybody hears `host`, and since every
phone has all of the state, the new one goes on from there. `host` is heard with `null` while nobody is sitting.

### 6.4 Falling and coming back

Each phone keeps the state of the room and the last 256 messages of each player. A
phone that comes back within the 45 seconds that a seat is kept says what it has,
the host sends what is missing in order, and the game hears `back`. If too much was
lost it gets the state alone, with `back({ missed: true })`. Meanwhile the games of the
others keep that player, marked `away`: a phone put down for ten seconds costs its owner
no turn.

A phone that shows something else is the same: a call over the game, another app in front, or another tab.
While its game is paused it says nothing in the room and hears nothing, on every platform. After five
seconds it is `away`, and if it was the host the next seat decides. When the game is seen again it comes
back as after a fall. A sheet of the app over the game does not pause it when there are others at the table.

Whoever comes back, or only watches, has from the host what they missed. So a host that is not
our app can leave out or change what somebody who is away said last, and what a watcher is told.
It cannot do it to anybody who was there to hear it.

Whoever falls does not decide: their game hears `["host", null]` when they fall, so that what one phone does for all is
not done twice, and who the host is when they are back. Alone in the room, one goes on deciding.

### 6.5 Limits

Eight seats and 16 people in all. A message to a room is up to 16 KB; the state of
a room up to 64 KB. Each phone sends up to 60 messages a second, joined by the app
in at most 20 packets. What goes over is dropped and the game is told once; a phone
that shouts is not heard by the others, and does not slow their apps. Only `msg` is
counted: of what is `set`, and of what is `mine`, a packet takes the last value of
each key, so a game may say where it is in every frame.

What a player sets of their own is up to 8 KB in all, names included, and the SDKs say so instead of sending more. A phone sends up to 64 KB a second in all.
`fast` is for up to a thousand letters: more than that goes in the line, as if it were not. From the
game to the app, messages of a room are up to 240 at once and 240 a second; past that they are not
heard, and the game is told `here` again.

### 6.6 The table

The same routes as the house games, with these for a game in a page. An app says that it knows
them with `?web=1`; without it, these tables are not in any list and answer 404, so that an older
app never meets a game it cannot draw.

- `game` is `web:<id>`, and `web` is `{ id, build, name, seats }`. `POST /api/play/tables` and
  `/chats/:id` take the version there is now; a build that is gone is `409 old_build`.
- The table is always in the `lobby`: it never starts, has no turn and no points. Whoever has `seat`
  below `web.seats` plays, and the others watch, up to 16 in all. Whoever frees a seat leaves it to
  the first who watches and did not say that they only want to (`watching`).
- `POST …/join { watch? }`; `PUT …/seat { play, to? }`: to play, to only watch, or to give the seat.
- To people outside the table the events are `play.web.invite`, `play.web.answer` and
  `play.web.place`; at the table they are the same as always.
- A play in a message (`web`) may carry `table`: its card is the way in while the table is open.

**A version under test** has tables too, opened from the same places. `POST /api/play/tables`,
`/chats/:id` and `/places/:kind/:id` take `build`, the version on the screen; without it, it is the
one of the gallery or, if it was never there, the one that this person tests. `web` then has
`channel` (`beta` or `dev`) and `by`, the name of who makes it.
Only whoever may run that version comes in: for a `beta`, its testers and its creator. To anybody
else at the door the card says `can: "testing"`, and `join`, an invitation and opening one are `403
test_only`; the app says that it is under test and whom to ask, or shows the invitation that they
have. It is not on the home page of whoever cannot enter. The table keeps its version until it ends,
whatever goes to the test after it, and whoever is taken out of the test loses the seat.

Two versions do not play together: a table of a test, one of another test and one of the gallery are
three tables, in the same chat too. So a **session from a computer** (`dev`), which opens on one
account alone (4.6), has a table of that account alone. It is there for the game to be in a room and
for its creator to see what it does in one, with a network that falls or is slow, and the app says so
at once: to play with friends, it goes to the test. On a computer the Studio has the phones of several
people. Each time it is saved there is a new table, with the new version.

---

## 7. Mods

### 7.1 The engine

QuickJS (quickjs-ng, pinned), compiled to WebAssembly and from there to C, which is
built into the app (`mobile/modules/zwo-engine`). So the engine can only touch its
own 32 MB: a fault in it, or a script that finds one, ends the mod and not the app.
The same `engine.wasm` runs in the browser version, in the Studio and in the
tests, so a mod behaves the same in all of them. `core/build.sh --check` makes the C
and the WebAssembly again and compares them with what is in the repository.

- Each mod has an engine and a thread of its own.
- Every loop of the engine looks at a flag, so anything can be stopped at any
  moment: 1.5 s to load, 400 ms for an event, 120 ms for a frame, all of them time of
  the processor. It may work three quarters of the time for ever, and all of it for 6 s.
- No `eval`, no `Function`, no dynamic `import`, no `WebAssembly`, no
  `SharedArrayBuffer`. The script is compiled once, and the compiler is taken away
  before its first line runs.
- It starts when there is something for it to do on the screen, and is stopped 30 s
  after there is not. What it offers is remembered, so a chat opens without starting any.

### 7.2 What goes in and out

Text in JSON, both ways, up to 256 KB each, and up to 1 MB a second from the mod.
What is larger goes in pieces (`part`), up to 1 MB. A mod that says more, that says something the
app cannot make sense of, or that costs the app more than 0.3 s of each second to hear, is stopped.
It may ask for 150 things at once and then 50 a second: what is past that is left out, the console
says so, and an action on what is shared is taken back. The words of a canvas and what is kept do not count. The
mod's end is the runtime (`sdk/mod/src/runtime`), which the app loads before the
script; the app's end is `mobile/data/mods/host.ts`, which knows nothing of React
Native: what the app does for a mod is given to it as doors (`Doors`).

A mod begins with `globalThis.__start`: who, where, theme, language, what was granted,
its files and what it kept. After that:

| Who | Message | |
|---|---|---|
| app | `look`, `grants`, `chat` | the theme, a permission or the chat changed |
| app | `event` with `name` and `data` | `command`, `button`, `action`, `receive`, `compose` |
| app | `open`, `close`, `touch`, `canvas` | a place on the screen, and what a finger did in it |
| app | `shared`, `shared.lost` | actions in their order, and with `from` how things were before them, which takes the place of what was there; one that did not leave is taken back |
| app | `reply` | to a `call`, with `value` or `error` (`code`, `message`) |
| app | `rest` | hand over what only you know, of every chat: you may be stopped, or somebody is asking |
| mod | `ready` | the script was read to its end, and has said all that it offers |
| mod | `has` | what it offers: a command, a button, an action, a type, a page, words with an effect |
| mod | `draw` | what changed in a tree. The first change goes at once, and the ones after it together, every 16 ms |
| mod | `call`, `do` | ask for something with an answer, and without one |
| mod | `part` | a piece of the text of a message that is too large for one |
| mod | `log`, `words`, `broken` | the console; the words that a canvas writes by number; a component threw |

Everything from a mod is read into a known shape, and counted. A mod opens a page only
within 5 s of a touch on something of its own, one for each touch (a finger that goes on moving is the same one), and sends only within
15 s. It vibrates within 10 s of one. A sound with no touch in the last two minutes is a sound
over the chat, and takes `chat.effects`. What it offers without the permission for it (an
action on a message, a page in the list of mods, changing what is written, words with an
effect) is left out, and the console says so.

### 7.3 Pages

The script writes JSX with function components and hooks, as in React. A small
reconciler inside the engine sends only what changed, and the app draws it with its
own components and the theme in force. What a tree may have is a closed list
(`sdk/mod/src/ui.ts` on one side, `mobile/data/mods/nodes.ts` on the other); what is
not on it is dropped, and numbers are held to what fits. Up to 2,000 nodes for each
view, 24 deep, each inside one thing only. The bar above a page and the title of a sheet are
the app's, and always say the name of the mod. Nothing of a mod is drawn outside its own place.

A mod knows people by an id, and by their name only with `chat.context` (its own person, with
`profile.basic`). `<Name of={person} />` is written by the app, so a mod that may not know who
somebody is can still draw their name.

### 7.4 Messages

A message of a mod is a text message whose sealed body also says which mod, which
type and its data:

```json
{ "zl1": { "text": "Yara abanou a conversa", "mod": { "id": "ao.exemplo.abanar", "v": "1.0.0", "n": "Abanar", "t": "abanar", "d": { }, "k": "mzxw6ytboi2dcnjs" } } }
```

`n` is its name, for whoever does not have it. `k` is what the mod knows the message by:
16 letters by chance, the same on every phone. Without `t` they are plain words that the
mod sent. So an app that knows nothing of mods shows the words. One that does shows the
mod's own drawing if the mod is installed, or the words, and under them always "via" and
the name, with "Install" when it is not there. Then the name is only what the other phone
says, so the id is beside it. It is never looked up by itself: that
would tell the server who got it.

State that a chat shares does not travel as messages. It is an ordered list of sealed
entries that makes no notification, no unread mark and no line in the list:

| | |
|---|---|
| `POST /api/chats/:id/shared` `{ "body" }` | `201 { "seq", "created_at" }`. `seq` goes up by one in each chat |
| `GET /api/chats/:id/shared?after=41&limit=200` | `{ "entries": [{ "seq", "sender_id", "body", "created_at" }], "first" }`, oldest first. `first` is the lowest that this person may have. When there are some and they may have none (they were from before they came, or were dropped), it is the last number + 1, and 0 only where nothing was ever shared |
| socket `chat.shared` | the same entry, to everybody in the chat and to the other phones of the sender |

Up to 64 KB each, 160 a minute for each person and chat, kept 180 days, and at most 2,000
and 4 MB for each chat, on the server and on the phone. It takes `message.send`. The server sees who wrote and how much, and not which mod it is of. Inside:

| | |
|---|---|
| `{ "m": mod, "n", "a", "x", "k", "z" }` | an action: on what, which, with what, a word of its own, and 16 letters by chance that the app adds. The same `z` by the same person under a later `seq` is the server giving it again, and counts for nothing |
| `{ "m": mod, "ask": true }` | somebody came later, cannot open what is from before, and asks how things are |
| `{ "m": mod, "u": seq, "s": { } }` | how things were after `seq`: one phone answers, the first that gets there |
| the same with `"f": 1` | the best that somebody had, as nobody who has it all has answered |

A phone works out how things are by itself, from the first action, and keeps it (`states`, after
`upto`). It also keeps from where on it saw every entry, and which was the last action of each mod that it let go to
make room. So a mod that does a great deal takes nothing from one that is quiet. It is missing something when what it
kept ends before an action that it never had, or has no more. Then it asks, and believes the first answer after its
question that says how things were at that entry or later: so a newcomer can be lied to by whoever answers first, and
nobody else can. It looks for the answer in the log, so the two need not be there at the same time. Meanwhile it goes
on with what it has, and neither keeps it nor tells it to others as if it were all.

After ten minutes without an answer nobody is left who has it all, or they are away. Then whoever asked tells the best
that they have, marked as such, and everybody who is missing something goes on from there, together. When somebody who
does have it all comes back, their answer takes its place.

An entry that does not open is kept and tried again for three days, less and less often, because the key
of a group may come a moment after it. Once it opens, everything that was worked out without it is done
anew: what is kept says which ones were missing, and a phone that is missing one does not say that it has it all. One
that came less than 10 minutes ago and is still closed keeps a phone from answering. All of this counts from when
the entry came to this phone, and the time of a question is that of the server, so a clock that is wrong changes nothing.

An answer goes in one entry, so a state over 44 KB (in bytes, and an `ã` is two) cannot be told to whoever comes later. The console
says so. A state goes through JSON after each action, so what JSON cannot say (`Infinity`, a `Map`, a
date) is the same on every phone. Two releases of a mod whose actions do different things give
different states in the same chat: whoever changes what an action does gives it another name.

A phone that is not as it should be can write anything here, so each action looks at who
does it (`by.id`) and at what it is given. `by.random()` comes from `seq`, the moment that the server wrote
down and the word of the action, so nobody knows it before the action was taken. An action uses nothing
that may differ from one phone to another.

### 7.5 Canvas

`onFrame` draws on a context whose calls are written as numbers in one buffer
(`mobile/data/mods/canvas.ts` reads them). The app turns it into a Skia picture, and a
browser into its own canvas. The script never touches the graphics card. One picture is
asked for after another, never two at a time. It has up to 131,072 numbers and 20,000 letters, and 60 ms
of the app: what is left of it is not drawn. After one that took long the app rests as long, so drawing
never has more than half of its time.

### 7.6 Storage, network and the phone

`storage.local` is 1 MB for each mod, with the names of the keys, in the encrypted database of the phone, and
goes when the mod is removed. It is written there at most every 0.4 s, and when the mod stops. `network` goes through the app: https, only the hosts
in the manifest and never where one of them sends it on to, no cookies, nothing of the person in
the headers, 15 s, up to 1 MB for each answer, 10 calls at once and 30 a minute. A photo, a recording and a position are
given one at a time, each with a sheet of the app, and never the camera itself.

The ids of people, of the chat and of a message are made for each mod (5.3), so two mods
cannot put together what they know.

### 7.7 Tests

`@zwosocial/mod/testing` (`sdk/mod/testing`) is a group of phones for Node: the engine,
the runtime and the app's end of the line, with no screen and with a time of its own.

---

## 8. Themes

A `yo.design` v1 document with its pictures beside it, named by path in the package.
Everything that it can say is something the app draws, in a chat, in the list and in the Studio alike
(`mobile/data/chat-wears.ts`, held by a test), and what is written on a colour of it moves as far as
reading needs. `wallpaperPattern`, `chatHeaderCompact`, `enterSends` and `squircleCorners` are no longer in
the format: a file that has them opens, and the checks say that they do nothing (`theme.gone`).
Installing puts it beside the ones that were there; using it is one touch, and going
back to the one before is another. The themes people already have do not change.

One that is made and sent from the phone ("Publicar", in the editor) is `tema.<handle>.<name>`,
with a number after it when that is taken. Its pictures are `screens/1.jpg` and `screens/2.jpg`,
a chat by day and by night.

## 9. Filters

`filter.json`, format `zwo.filter` version 1:

```json
{
  "format": "zwo.filter", "version": 1,
  "steps": [
    { "matrix": [1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 0,0,0,1,0] },
    { "lut": "lut.png", "with": { "amount": "$strength" } },
    { "shader": "grain.sksl", "images": { "paper": "paper.webp" }, "with": { "much": 0.4 } },
    { "picture": "frame.webp", "fit": "cover", "blend": "over" }
  ],
  "controls": [{ "id": "strength", "name": { "pt": "Força", "en": "Strength" }, "min": 0, "max": 1, "start": 0.8 }],
  "thumbnail": "thumb.webp"
}
```

One file for the photo, the video, the live and the call. The steps run in order on the
graphics card, through Skia, each on what the one before it left, so the same recipe
gives the same picture on every phone, in a browser and in the Studio.

### 9.1 The steps

| Step | What it does | What it may say |
|---|---|---|
| `matrix` | 20 numbers, 4 rows of 5: how much of red, green, blue and alpha each colour is made of, and what is added to it, from 0 to 1. None above 255 | `with.amount` |
| `lut` | a table of colours. 512 by 512, or a strip of N squares of N, N from 16 to 45 (1024 by 32 is N = 32). Red goes across a square, green down, and blue from one square to the next. PNG or WebP without loss: a JPEG loses colours | `with.amount` |
| `shader` | a program in SkSL, in a file of its own | `with`, `images`, `linear` |
| `picture` | a picture laid over | `fit`: `cover` (default), `contain`, `fill`. `blend`: `over` (default), `multiply`, `screen`, `overlay`, `darken`, `lighten`, `add`. `with.amount` |

`amount` is how much of the step there is over what came before it, from 0 to 1. A value in
`with` is a number, a list of up to 4, or `"$id"`: wherever the person has that control.

`thumbnail` is the picture that the gallery shows the filter by. Without one it is the first
of `screens`.

### 9.2 What a shader is given

`half4 main(float2 at)` gives the colour of the point `at`. A shader declares what it uses of these:

| | |
|---|---|
| `uniform shader image` | the picture so far. `image.eval(at)` |
| `uniform float2 size` | of the picture, in points |
| `uniform float time` | seconds since it began, back to 0 after 3600. In a photo it is always 0 |
| `uniform float seed` | from 0 to 1, another one for each photo and video, and the same for all of it |
| `uniform float2 touch` | where a finger is, from 0 to 1, and -1 while there is none |
| `uniform shader <name>` | each picture of `images`. It repeats on all sides |
| `uniform float2 <name>Size` | how many points that picture has |
| `uniform float`, `float2`, `float3`, `float4` | each value of `with`, by its name |

- **Coordinates** are points of the picture, from the top left. A photo has ten times the points
  of the viewfinder, so whatever is measured is measured against `size`.
- **Colours** are sRGB, from 0 to 1, premultiplied by their alpha. With `"linear": true` in the
  step, the shader gets and gives light as it is, and what is around it is converted.
- Pictures of `images` are read as they are, with no smaller copies of them: a shader that looks
  at one from far sees it shimmer.
- Names are letters, digits and `_`, without two `_` together, and none of those above.

### 9.3 The limits

| | |
|---|---|
| Steps | 8 |
| Controls | 8, with a name in both languages |
| Pictures of one shader | 4, up to 2048 points on a side |
| All the pictures together | 16 million points, each picture counted once |
| Text of a shader | 16 KB |
| Values in `with` | 16 |
| Looks at a picture, for each point | 64, in all the steps together. Loops count as often as they run |
| Loops | `for`, with an end that is a number |
| Names | one for each constant and each function: none is declared twice, not even in another place or with other parameters |

`zwo check` and the Studio compile each shader, and say what is wrong with its line
(`filter.shader`), what asks too much (`filter.slow`, an error above 4000 and a warning above
1200, where 1 is about one operation on each point), and what is given and never used
(`filter.unused`). The server has no graphics card: it holds the shape and the sizes, and leaves
the shaders to whoever reviews. The app compiles them again before it draws one.

### 9.4 When a phone cannot keep up

The app measures what each frame takes on the card. Over 45 frames above 16 ms (12 ms in a live
or a call), it works on a smaller picture: three quarters, and then half. If that is not enough it
takes the filter off, says so, and the camera, the video or the call goes on without it. The Studio
does the same and says the same.

A phone that gets hot goes to the smallest picture by itself, and says so. If it is still as hot a
minute later, or is about to stop by itself, the filter comes off, and that is said too.

A filter of somebody else is written down before the card is given it, in whatever way: worn, about
to be, as a small picture or into a file. One that closes the app twice is not tried again until its
next version, and whoever chooses it is told why.

A photo or a video whose filter cannot be drawn is not written, and whoever sends it is told.

### 9.5 Made on the phone

"Criar", in the row of filters: a photo, ten sliders and a curve. What comes out is a package like
any other: a table of 1024 by 32 as `look.png`, and `edges.sksl` and `grain.sksl` (with `grain.png`)
when they were used. It is sent as section 4.3 says, as `filtro.<handle>.<name>`.

### 9.6 What draws it

- **Phones**: `mobile/modules/zwo-lens`. C++ over Skia (`cpp/`), on OpenGL ES 3 on Android and on
  Metal on iPhones. Frames go from the camera or the decoder to the card, and from there to the
  screen and to the encoder, and never through the processor. On Android its core is compiled into
  `librnskia.so`, by a patch of React Native Skia: that library hides the symbols of the Skia in it,
  and a second Skia would weigh 3 to 5 MB for each kind of processor. Ours adds about 0.1 MB, compressed.
- **Browsers and the Studio**: `mobile/data/lens/run-web.ts`, over CanvasKit, which comes only when
  a filter is first asked for (2.9 MB).
- **Stills in JavaScript**: `mobile/data/lens/painter.ts`, over React Native Skia. It is also what a
  phone has left when the module cannot start there: filters on photos, and none on what moves.
- All three draw the same program, that `mobile/data/lens/program.ts` makes of a recipe.
  `mobile/modules/zwo-lens/tests/same.ts` draws every one of ours in the three and compares them,
  point by point: no colour may be further than 2 in 255, but for 3 points in 10,000, on hard
  edges, which may be 4 away.

---

## 10. The command line and the Studio

`zwo` (`sdk/cli`) makes, runs, checks and sends. `zwo dev` opens the **Studio** in
the browser: up to 8 phones side by side playing together, with any theme, size,
language, letter size and network, each with a character of its own, a console, the frames, what is stored, and a code
to open the same thing on a real phone. A 3D world is made there with the hands
([worlds.md](worlds.md), 8). `zwo mcp` offers all of it to a coding agent.

| Command | |
|---|---|
| `zwo new [template]`, `zwo mod new`, `zwo game new` | starts from something that already runs. A name that is no template makes a 3D world with that name |
| `zwo dev`, `zwo mod dev`, `zwo game dev [folder]` | the Studio, and the code for the phone |
| `zwo check [--fix]` | what the server would say; `--fix` squares the icon and photographs a game that has no cover |
| `zwo test` | `tests/*.test.ts`: a game is played in a browser with as many players as they ask for, and a mod on the phones of `@zwosocial/mod/testing`. A test that imports `@zwosocial/world/testing` needs no browser either |
| `zwo build` | writes the package |
| `zwo login`, `zwo logout`, `zwo whoami` | |
| `zwo beta`, `zwo submit`, `zwo withdraw` | to the testers; to the review; out of the review |
| `zwo status`, `zwo testers`, `zwo errors`, `zwo feedback`, `zwo stats`, `zwo publish` | what happened after |
| `zwo mcp` | for agents |
