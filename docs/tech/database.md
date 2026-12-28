# 💾 Database

> Where each piece of data lives, and why.

ZwoSocial splits data across three stores with different guarantees:

| Store        | Where        | Holds                                              | Encryption       |
|--------------|--------------|----------------------------------------------------|------------------|
| PostgreSQL   | Server       | Authoritative metadata, public content, pending envelopes | At rest (disk/KMS) |
| Redis        | Server       | Queues, cache, presence, pub/sub                  | At rest (disk)   |
| SQLite       | User device  | Full chat history, drafts, contacts cache          | SQLCipher (per-user) |

No MongoDB — Postgres handles the structured data; documents that need flexible shape are stored as JSONB columns.

---

## PostgreSQL — server, authoritative

Naming: `snake_case`, UUIDv7 primary keys, `created_at` / `updated_at` on every table.

### Identity

```sql
CREATE TABLE users (
  id              UUID PRIMARY KEY,
  phone_hash      BYTEA UNIQUE NOT NULL,         -- hashed phone, never plaintext
  username        VARCHAR(50) UNIQUE NOT NULL,
  username_public BOOLEAN NOT NULL DEFAULT TRUE,
  username_pending BOOLEAN NOT NULL DEFAULT FALSE, -- the server made the name; the owner still has to choose one
  display_name    VARCHAR(100) NOT NULL,
  bio             TEXT,
  avatar_uri      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE devices (
  id              UUID PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,                 -- "iPhone 15 Pro"
  platform        TEXT NOT NULL,                 -- ios | android | web | desktop
  push_token_enc  BYTEA,                         -- FCM/APNs, encrypted at rest
  signal_identity BYTEA NOT NULL,                -- public identity key
  registered_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sessions (
  id              UUID PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id       UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  token_hash      BYTEA UNIQUE NOT NULL,
  refresh_hash    BYTEA UNIQUE NOT NULL,
  expires_at      TIMESTAMPTZ NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Signal pre-key bundles

```sql
CREATE TABLE signed_pre_keys (
  device_id    UUID REFERENCES devices(id) ON DELETE CASCADE,
  key_id       INT  NOT NULL,
  public_key   BYTEA NOT NULL,
  signature    BYTEA NOT NULL,
  rotated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (device_id, key_id)
);

CREATE TABLE one_time_pre_keys (
  device_id    UUID REFERENCES devices(id) ON DELETE CASCADE,
  key_id       INT  NOT NULL,
  public_key   BYTEA NOT NULL,
  consumed     BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (device_id, key_id)
);
```

Clients top up one-time pre-keys in batches; the server warns when stock falls low.

When a device publishes a different identity key, its earlier signed and one-time pre-keys are deleted in the same transaction: a reinstalled iPhone is still the same device, but it no longer has their private halves.

### Messages

Server only stores **ciphertext envelopes pending delivery** — never plaintext, never long-term.

```sql
CREATE TABLE message_envelopes (
  id              UUID PRIMARY KEY,
  recipient_id    UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  sender_id       UUID NOT NULL REFERENCES users(id),
  ciphertext      BYTEA NOT NULL,                -- Signal session ciphertext
  envelope_type   SMALLINT NOT NULL,             -- pre-key vs regular
  inserted_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ NOT NULL           -- short TTL, e.g. 30 days
);
CREATE INDEX ON message_envelopes (recipient_id, inserted_at);
```

When a recipient acks delivery, the envelope is deleted.

### Groups

```sql
CREATE TABLE groups (
  id              UUID PRIMARY KEY,
  name            TEXT NOT NULL,
  description     TEXT,
  avatar_uri      TEXT,
  owner_id        UUID NOT NULL REFERENCES users(id),
  history_mode    TEXT NOT NULL DEFAULT 'off',   -- off | view-only | full
  history_limit   INT,                            -- null = all
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE group_members (
  group_id        UUID REFERENCES groups(id) ON DELETE CASCADE,
  user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
  role            TEXT NOT NULL DEFAULT 'member', -- owner | admin | member
  joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, user_id)
);
```

### Channels (public broadcast)

```sql
CREATE TABLE channels (
  id              UUID PRIMARY KEY,
  handle          TEXT UNIQUE NOT NULL,
  name            TEXT NOT NULL,
  bio             TEXT,
  avatar_uri      TEXT,
  owner_id        UUID NOT NULL REFERENCES users(id),
  verified        BOOLEAN NOT NULL DEFAULT FALSE,
  category        TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE channel_posts (
  id              UUID PRIMARY KEY,
  channel_id      UUID NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  body            TEXT,
  media_uri       TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE channel_comments (
  id              UUID PRIMARY KEY,
  post_id         UUID NOT NULL REFERENCES channel_posts(id) ON DELETE CASCADE,
  parent_id       UUID REFERENCES channel_comments(id) ON DELETE CASCADE,
  author_id       UUID REFERENCES users(id),
  anonymous       BOOLEAN NOT NULL DEFAULT FALSE,
  body            TEXT NOT NULL,
  pending         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Stories

```sql
CREATE TABLE stories (
  id              UUID PRIMARY KEY,
  owner_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  media_uri       TEXT NOT NULL,
  visibility      TEXT NOT NULL,                 -- contacts | except | close | public
  expires_at      TIMESTAMPTZ NOT NULL,          -- 24h–72h
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Posts and reels

```sql
CREATE TABLE posts (
  id                       UUID PRIMARY KEY,
  author_id                UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind                     TEXT NOT NULL,                 -- post | reel
  caption                  TEXT NOT NULL DEFAULT '',
  visibility               TEXT NOT NULL,                 -- public | contacts | close | custom
  allow_comments           BOOLEAN NOT NULL DEFAULT TRUE,
  allow_anonymous_replies  BOOLEAN NOT NULL DEFAULT FALSE,
  comments_private         BOOLEAN NOT NULL DEFAULT FALSE,
  allow_reactions          BOOLEAN NOT NULL DEFAULT TRUE,
  stories_until            TIMESTAMPTZ NOT NULL,          -- also among the stories until then
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE post_audience (                             -- the two lists of a post
  post_id  UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rule     TEXT NOT NULL,                                -- allow | hide
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE post_comments (
  id            BIGSERIAL PRIMARY KEY,
  post_id       UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id     BIGINT REFERENCES post_comments(id) ON DELETE CASCADE,  -- one level of replies
  body          TEXT NOT NULL,                           -- 1 to 500 characters
  is_anonymous  BOOLEAN NOT NULL DEFAULT FALSE,          -- author_id is kept and never sent
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

`post_reactions` and `post_comment_reactions` hold one row per person and emoji.
Who sees a post is one SQL expression, `audience.Post` in
`internal/platform/audience`, used by the grid, the post, its comments and its
files. The slides are in `post_media`.

### Badges

```sql
CREATE TABLE badges (
  id              UUID PRIMARY KEY,
  code            TEXT UNIQUE NOT NULL,
  name            TEXT NOT NULL,
  icon            TEXT NOT NULL,
  criteria        JSONB NOT NULL
);

CREATE TABLE user_badges (
  user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
  badge_id        UUID REFERENCES badges(id) ON DELETE CASCADE,
  granted_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, badge_id)
);
```

### What creators make (#753, #754)

Migrations `0130` to `0137`. The files are on disk, by their hash (`PACKAGES_DIR`, `internal/platform/packstore`); these tables say what they are.

| Table | Holds |
|---|---|
| `creators` | an account that makes things: a handle, a name, strikes. Apart from the account, which nothing public of a creator says |
| `creators_invited` | who may become one while that is not for everybody |
| `creator_computers`, `creator_logins` | command lines that are signed in (only the hash of the token), and the ones that ask to be, for ten minutes |
| `creations` | each creation: whose it is, which version is in the gallery, how it is shown, and how many people said yes to it. A row without a creator is a game of the team |
| `creation_versions`, `creation_files` | what was sent: state, manifest, findings, seal, and the hash of each file. No reference to `creations`, because what is only tried is nobody's yet. `state_at` is since when it is in that state, by a trigger, and what is let go of after a while is counted from there |
| `creation_uploads`, `creation_upload_files`, `creation_sessions` | what is on its way in, and the folders that are open on a phone, for a day |
| `creation_off`, `creation_off_seq` | what no phone runs any more, and the number of that list. It stays when a creator leaves |
| `creator_answers` | what a creator wrote to the team, about a creation, a version or the account, and the answer. It goes a year after the answer, or with the account |
| `creation_favorites`, `creation_blocks`, `creator_blocks`, `creation_reports` | what somebody marked, hid or told the team about. A report stays when the creation went with the account of its creator |
| `creation_testers`, `creation_invites`, `creation_runs`, `creation_errors`, `creation_feedback` | tests: who said yes to one, and how it ran for them. An error of a version in the gallery says nothing of who |
| `creation_scores` | the best result of a person on a board, for each chat and over all |
| `creation_saves` | progress. The person and the game are keyed hashes and the data is encrypted, with keys made from `MESSAGE_KEY` |
| `creator_names_gone` | hashes of the handles and ids of whoever left, written by triggers when a row goes. Nobody else gets them |
| `chat_shared`, `chat_shared_last` | the sealed entries that the mods of a chat share, and the last number given in each chat |

**There is no table of who has what.** The number in `creations.users` goes up once for each person in 30 days, by a keyed hash that lives in Redis. What names a person is what they did themselves: a favourite, a report, a result on a board, a yes to a test.

One version of a creation is `public`, one waits in `review` and one is out to testers, held by partial unique indexes whatever two requests do at once. What locks more than one thing takes them in this order: the creator, the creation, its versions, the number of the list of what is off.

What time takes away (`creators.Sweeper`): expired logins, uploads, sessions and invites; tests after 90 days; the files of a release that is not one of the last ten, and after 30 days those of what was refused, taken back or is over (180 for what was switched off); runs after 90 days, errors after 180, comments and closed reports after a year, progress that nobody touched in two years; and then every file on disk that no row speaks of. `chat_shared` goes after 180 days (`retention`).

**At a table** (`0138`, `0139`, `0151`). `play_tables.players` is who was chosen to play, empty when the seats are for whoever comes first. A game in a page is played at the tables of the `play` module, where `play_tables.game` is
`web:<id>`. `web_build`, `web_name` and `web_seats` are what the table began with: a new release changes nothing for whoever is playing, and the
files of that build stay while a table with it is open. `web_channel` is empty for the gallery and for the games of the team, `beta` for a
version under test and `dev` for one that is on a computer, and `web_by` is who makes it. `play_people.watching` is whoever came only
to watch, and is not given a seat that is freed.

---

## Redis — server, ephemeral / hot-path

### Keys

| Key pattern              | Type     | TTL    | Purpose                                  |
|--------------------------|----------|--------|------------------------------------------|
| `session:{token_hash}`   | hash     | session lifetime | Auth token cache                |
| `presence:{user_id}`     | string   | 60 s   | Online / last-seen heartbeat             |
| `typing:{chat_id}`       | set      | 5 s    | Currently typing users                   |
| `rl:{ip}:{action}`       | counter  | window | Rate limit windows                       |
| `mark:yes:{hash}`        | string   | 30 days | Somebody said yes to a creation, so that they count once. The hash has a key, and says neither who nor what |
| `count:{what}:{who}`     | counter  | window | What creators, testers and mods may do in a while |

### Streams (queues)

| Stream                  | Producer            | Consumers              |
|-------------------------|---------------------|------------------------|
| `q:messages.deliver`    | Messages controller | Realtime workers       |
| `q:push.send`           | Notifications svc   | Push workers (FCM/APNs)|
| `q:media.process`       | Media controller    | Media workers          |

### Pub/sub

Real-time fan-out across API instances: `rt:user:{user_id}` channels carry serialised WS frames.

---

## SQLite — on the device, the source of truth for the user

The mobile app holds **the full chat history** in `db.sqlite` encrypted by SQLCipher with a key kept in the OS keychain. The server cannot reconstruct it.

Tables (abbreviated):

```sql
chats (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  avatar_uri TEXT,
  last_message_at INTEGER,
  unread_count INTEGER NOT NULL DEFAULT 0,
  pinned INTEGER NOT NULL DEFAULT 0,
);

messages (
  id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  author_id TEXT,
  body TEXT,
  media_kind TEXT,                -- image | video | audio | document | location | contact | poll | event | game
  media_uri TEXT,
  status TEXT NOT NULL,           -- sent | delivered | read
  reply_to_id TEXT,
  created_at INTEGER NOT NULL
);

reactions (
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  count INTEGER NOT NULL,
  mine INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (message_id, emoji)
);

attachments (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  data BLOB                       -- small payloads inline (location, contact, poll, event)
);

signal_sessions (peer_id TEXT, device_id TEXT, state BLOB, PRIMARY KEY (peer_id, device_id));
signal_identity (peer_id TEXT PRIMARY KEY, key BLOB, trust INTEGER);

drafts (chat_id TEXT PRIMARY KEY, body TEXT, reply_to_id TEXT, updated_at INTEGER);
sync_cursors (kind TEXT PRIMARY KEY, value TEXT);
```

Full schema and sync model in [local-storage.md](./local-storage.md).

---

## Migrations

- One SQL file per change, applied in order, in `server/migrations/`.
- Tooling: [golang-migrate](https://github.com/golang-migrate/migrate) at startup and in CI.
- Rolling, backwards-compatible migrations only. No destructive change without a deprecation window.
