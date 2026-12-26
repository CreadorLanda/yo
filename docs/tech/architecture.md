# 🏗️ Architecture

> How ZwoSocial is shaped: a security-first messaging platform with an on-device store and a thin server.

---

## Goals

1. **End-to-end encryption by default.** The server must not be able to read user content.
2. **Messages live on the device.** The server is a relay for ciphertext envelopes and authoritative metadata.
4. **Modular monolith** in Go organised as MVC modules — easy to split later, fast to build now.
5. **Operational simplicity.** PostgreSQL + Redis only. No MongoDB.

---

## High-level shape

```
   Mobile / Web client
   ├─ SQLite (SQLCipher, encrypted)   ← full chat history, on device
   └─ TweetNaCl                       ← E2E sessions
            │
            │  HTTPS / WSS (TLS 1.3, certificate pinning)
            ▼
┌─────────────────────────────────────────────────────────────┐
│                    ZwoSocial API (Go)                       │
│  ┌────────────┐  ┌────────────┐  ┌────────────────────────┐ │
│  │ Controllers│→ │ Services   │→ │ Repositories           │ │
│  │ (HTTP/WS)  │  │ (logic)    │  │ (pgx → Postgres)       │ │
│  └────────────┘  └────────────┘  └────────────────────────┘ │
│         │                                                   │
│         ▼                                                   │
│   Realtime hub (WebSocket) ── Redis pub/sub fan-out         │
└──────┬──────────────────────────────────────────────────────┘
       │                  │                    │
       ▼                  ▼                    ▼
   PostgreSQL          Redis              Object Storage
   (authoritative)     (queues, cache,    (encrypted media
                        presence, pub/sub) blobs)
```

---

## Components

### Mobile client
- Holds the full chat history in **SQLite (SQLCipher)**.
- Uses **TweetNaCl (X25519)** in a construction written for this project; group chats use a per-epoch sender key. This is **not** the Signal Protocol and has no Double Ratchet — see [security/encryption](../security/encryption.md).
- Talks to the API over HTTPS for request/response and WSS for real-time.
- Stores the database key in the **OS keychain** (iOS Keychain / Android Keystore); optional biometric unlock on launch.

### API server (Go, modular monolith)
- One process, organised as MVC modules per feature (`auth`, `users`, `messages`, `groups`, `channels`, `stories`, `media`, `badges`, `notifications`, `ai`).
- HTTP via Gin/Echo, real-time via a WebSocket hub with Redis pub/sub fan-out (so the server can scale horizontally).
- Authoritative for **metadata** (users, devices, groups, channels, public stories, badges, push tokens, key bundles) — not for message content.

### PostgreSQL
- Users, devices, key bundles (identity / signed pre-keys / one-time pre-keys), group membership, channel content, public stories, badges, audit logs.
- Holds **only ciphertext** for pending message envelopes (deleted after delivery).

### Redis
- **Queues** (Redis Streams): message delivery, push notifications, media processing.
- **Cache**: session tokens, rate limit counters.
- **Presence**: `presence:{user_id}` with short TTL.
- **Typing**: `typing:{chat_id}` (TTL 5 s).
- **Pub/sub**: cross-instance real-time fan-out.

### Object storage (S3-compatible)
- Encrypted media (images, video, voice, documents).
- Per-file Data Encryption Key (DEK) wrapped by a Key Encryption Key (KEK) in KMS/Vault.
- Server cannot read media in plaintext.

---

## Code by creators

People make mods, web games, 3D worlds, themes and filters, and others run them. The rule that holds everything else is that
none of it runs with what the app has: each kind has a place of its own, that can touch only what it is given
([decision 0003](../decisions/0003-code-by-creators.md), contract in [creators.md](./creators.md)).

```
 their computer                      server                              a phone
 ┌──────────────┐  files by hash  ┌──────────────────────────────┐    ┌──────────────────────────────┐
 │ zwo (sdk/cli)│ ──────────────▶ │ creators   upload, review,   │    │ data/creations  the seal, the │
 │  the Studio  │                 │            gallery, testers  │    │   permissions, updates        │
 │  zwo check ──┼─ same code ───▶ │ platform/creations the check │    │ data/mods      one QuickJS    │
 └──────────────┘                 │ platform/packstore files     │──▶ │   engine each (modules/       │
                                  │ webgames   the closed page   │ sealed│   zwo-engine)              │
                                  │ play       tables for games  │    │ data/web-games one closed     │
                                  └──────────────────────────────┘    │   page each, rooms on LiveKit │
                                                                      │ modules/zwo-lens  filters     │
                                                                      └──────────────────────────────┘
```

- **A version is a seal**: a list of files with their hashes, signed by the server. A phone runs nothing whose files, signature
  or age are not the ones it was shown, and stops what is on the signed list of what was switched off.
- **The check is one Go package** (`internal/platform/creations`), which the server runs, and which `zwo check` and the Studio run
  as WebAssembly.
- **Mods** run in QuickJS, compiled into the app, with no DOM. What they draw is a tree that the app draws. **Web games** run in a
  page with no origin and a policy that lets out only the hosts of their manifest. **Filters** are recipes and shaders for the
  graphics card. **Themes** are data.
- **What people share goes sealed.** The actions of a mod go as entries that the server puts in order (`chat_shared`), and the
  moves of a game through LiveKit, with a key that the server does not have.
- **Nobody learns who uses what.** A creator sees a number.
- The app and the kits have the same code where they must agree: `sdk/games` and `sdk/mod` are the other end of
  `mobile/data/web-games` and `mobile/data/mods`, and the Studio is made of the app's own files.

---

## Request lifecycle (text message, native chat)

1. Client A composes a message, encrypts to each recipient device with TweetNaCl, produces N ciphertext envelopes.
2. Client A `POST /messages` with the envelopes + addressing metadata.
3. Controller validates auth → Service persists envelopes in Postgres → enqueues delivery on `q:messages.deliver`.
4. Workers fan envelopes out: push WS frames to online recipients via Redis pub/sub, schedule push notifications for offline ones.
5. Client B receives the envelope over WS, decrypts with TweetNaCl, persists to its local SQLite, acks.
6. Server deletes the envelope (or expires it after a short TTL if no ack).

The server never sees plaintext.

---

## Why a modular monolith (and not microservices yet)

The earlier draft of this document showed five services. We start with **one** Go binary for these reasons:

- The whole team / contributors can run one process locally.
- Cross-module transactions (signing up a user, granting a badge, etc.) stay simple.
- Real-time fan-out is easier within one address space.
- We get the *organisational* benefits of services (clear module boundaries, MVC layering) without the operational cost of many deployments, service meshes, and distributed tracing.
- Splitting is a refactor, not a rewrite, because each module owns its package and its tables. When a module needs to scale independently, we extract it.

---

## Branch strategy

- `backend/base` — base branch (scaffold, docs, shared platform code).
- `backend/<feature>` — one branch per backend issue (see [services-and-branches.md](./services-and-branches.md)).
- PRs go into `backend/base`; `backend/base` merges into `main` when the backend MVP is stable.

---

## Related documents

- [Database](./database.md) — Postgres + Redis schema, on-device SQLite.
- [Backend (Go, MVC)](./backend-go.md) — code layout and conventions.
- [Local storage](./local-storage.md) — on-device SQLite + SQLCipher.
- [Services & branches](./services-and-branches.md) — feature → branch → issue map.
- [Creations](./creators.md): mods, web games, themes and filters, the contract between all the parts.
- [Worlds](./worlds.md): the kit for 3D games.
- [Encryption](../security/encryption.md) — Signal Protocol, at-rest, in-transit.
