# 🔐 Encryption

> Security-first messaging means **the server can't read messages, even if compromised.** Three layers — in transit, end-to-end, at rest — work together so this holds in practice, not just in slides.

---

## In transit

- TLS 1.3 only. TLS 1.2 disabled.
- Certificate pinning on mobile clients (rotation handled via a signed update channel).
- HSTS + Strict-Transport-Security with preload on web origins.

---

## End-to-end (custom X25519 / TweetNaCl)

> **This is not the Signal Protocol.** An earlier version of this document said
> it was, and said the project used libsignal. Neither was ever true —
> `libsignal` appears in no manifest, on the client or the server. What follows
> describes what the code does.

Encryption happens on the device with [TweetNaCl](https://tweetnacl.js.org/)
(`mobile/data/crypto/`). The server stores the resulting ciphertext and holds
no client-side E2EE keys. A separate, optional server-side `MESSAGE_KEY` layer
is described under [At rest](#at-rest); it is not an E2EE key.

### Keys

| Key type          | Lifetime              | Purpose                                        |
|-------------------|-----------------------|------------------------------------------------|
| Identity key      | Long-lived per device | X25519 for DH, plus an Ed25519 key that signs the SPK. Published as `identity_key` = X25519 \|\| Ed25519. This Ed25519 key is not the gallery signing key (#753). |
| Signed pre-key    | Uploaded per device   | Lets a peer start a session while you are offline. The initiator refuses the handshake unless the Ed25519 signature verifies. |
| One-time pre-keys | Batched, single-use   | Consumed at session start                      |
| Group sender key  | Per group, per epoch  | Fan-out after pairwise distribution            |

### Envelopes

Two wire formats, both `prefix.header.body` with base64url parts:

- `soc1.` — direct. Header carries `v`, `ik` (sender identity), `n` (counter),
  plus handshake fields on the first messages. Since #676 clients send `v: 2`:
  the message key is derived from the root, the sender's identity key and `n`,
  so each direction of a conversation has its own keys, and the body starts
  with a random 24-byte nonce. `v: 1` used one key and a counter nonce for
  both directions, so the two people's messages at the same counter shared a
  key and nonce; it is still read for old history but never sent.
- `soc1g.` — group. Header carries `v`, `s` (sender UUID), `e` (epoch), `n`.

The server validates the **shape only** — it never opens the body, derives a
key, or checks a MAC.

### Another phone, other keys

Somebody who installs the app again, or signs in on a new phone, has other keys
unless they restore a backup. What is sealed for the old ones opens for nobody
(#812).

- **The server notices.** When a phone publishes an identity it did not have
  before, the person's groups go on to a new epoch, so everybody makes and hands
  out a key again. The people of their chats hear `keys.changed`. One account can
  move its groups eight times an hour, and a bot in privacy mode moves none.
- **The sender asks.** Before sealing for somebody, the app checks that they
  still publish the identity its session is for, at most once in five minutes,
  and again after `keys.changed`. If not, it makes a new session, keeps the old
  roots to read history, and the chat says that the keys changed.
- **A second key is taken beside the first.** One member may have two keys in one
  epoch. Each is taken only if it opens under the pairwise session with that
  member.

Messages sent before the change stay sealed on the new phone without a backup.

### PIN key backup

Keys never leave a phone except in one form: a backup the person makes in
Settings › Privacy › Key backup, so a new phone can open old messages.

- **Two halves from the PIN.** The phone stretches a 6-digit PIN with scrypt
  (`scrypt:14:8:1`, a fresh 16-byte salt) into 64 bytes. The first 32
  (`auth_key`) go to the server to prove the PIN; the last 32 (`pin_key`)
  never leave the phone.
- **A share only the server can compute.** The server answers a right
  `auth_key` with `server_key = HMAC-SHA256(KEY_BACKUP_SECRET, user, nonce)`.
  `KEY_BACKUP_SECRET` is in the server's environment, not its database, so a
  copy of the database has neither the share nor a way to check a PIN guess.
- **The seal.** `HKDF-SHA256(pin_key ‖ server_key)` keys a secretbox over the
  identity, signed pre-key, one-time keys, every pairwise session, every
  group key and the key of every imported conversation. The server stores only
  the sealed bytes.
- **Counted guesses.** Three wrong PINs cost nothing; after that each one waits
  longer (1 h, 6 h, 24 h, 3 d, then 7 d). The tenth wrong PIN in a row deletes
  the backup. A wait is checked before the PIN, and the count is saved in the
  same transaction as the check.
- **Restoring** makes the backed-up identity this phone's again (peers keep the
  safety number they know) and keeps the identity the new phone made after
  signing in as *retired*, tried only when a handshake does not open otherwise.
  Restored sessions join the current ones as past roots. Own group sending keys
  skip their counter a million ahead, so no nonce is used twice.
- **What it does not protect against:** someone with both the database and
  `KEY_BACKUP_SECRET` can try all million PINs offline. Losing or changing
  `KEY_BACKUP_SECRET` makes every backup impossible to open.

### Conversations imported from WhatsApp

A person can bring a conversation they exported from WhatsApp (#771). The export
is read on the phone; the server gets a sealed copy, so that a lost phone does
not lose the conversation.

- **One key per import**, 32 random bytes, made on the phone. It stays there and
  travels only inside the [PIN key backup](#pin-key-backup). Without that backup
  the copy opens on this phone and nowhere else, and the import screen says so.
- **The text** is packed in parts, compressed and sealed with
  XSalsa20-Poly1305. Each part carries the import's id and its own place, so a
  server that swaps or reorders parts produces a copy that does not open. Who is
  in the conversation, its name and its dates are in a sealed header.
- **Photos, voice notes and documents** are encrypted one by one like any media
  in a chat, with a key of their own that is written only in the sealed parts.
- **What the server still sees:** that an account has an import and when it was
  made, how many parts and files it has, their sizes, and which files are its own.
- **Only the importer sees it.** Nobody else in the chat receives the imported
  messages.
- **An answer carries what it quotes.** The others do not have the message, so its
  words (up to 300 characters) or what it was, and the account that said it, go
  inside the sealed answer. The names the importer uses in WhatsApp, and the photo
  or file itself, do not.

Before imported messages appear in a chat of two, the other person is asked
whether the conversation is theirs. In a group, an admin is asked to authorise it;
an admin who imports asks nobody. The request is an ordinary end-to-end encrypted
message (`import_request`) with up to eight lines of the conversation, which in a
group every member can read; the names the importer uses in WhatsApp are not in it. The answer, yes or no, is
kept by the server in the clear, like a poll vote without its text. The rule is
kept by the importer's app and not by the server, which cannot read an import and
so cannot tell what one is for: a modified app could show its owner an import
nobody confirmed. It would show it to its owner only.

### What this construction does not give you

Stated plainly, because the previous version of this page claimed all three:

- **No Double Ratchet.** There is a monotonic send counter the code calls a
  "simple ratchet". It orders messages and detects replays. It does not rekey
  per message.
- **No forward secrecy** worth the name. Compromising a device's long-term key
  exposes past messages that device can still decrypt.
- **No post-compromise security.** There is no mechanism that heals a session
  after a key leak.

### Not audited

No independent review has been done. The construction was written for this
project. If you need the properties Signal gives you, use Signal — this is an
honest messenger, not an equivalent one.

Improving this is [tracked work](https://github.com/CreadorLanda/yo/issues),
not a settled state.

## At rest

### On the server

- **Postgres data files:** host or provider-level disk encryption has not been verified. Do not assume it is enabled.
- **Push tokens:** `push_devices.token` is stored as plaintext. The older `devices.push_token_enc` column is not used by the notification code.
- **Session tokens:** access and refresh tokens are stored as SHA-256 hashes in `sessions.token_hash` and `sessions.refresh_hash`; the original bearer tokens are not stored there.
- **Message content:** when a valid 32-byte `MESSAGE_KEY` is configured, the server adds AES-256-GCM encryption to message content. This key is read from the server environment; it is not held in KMS or Vault. If the key is missing or invalid, the repository falls back to storing message content as received. This server-side layer is separate from client-side end-to-end encryption and does not protect data from a server compromise.
- **Media files:** the server does not encrypt uploaded files with per-file keys. Files already encrypted by the client before upload remain ciphertext; other uploads are stored as received.
- **Backups:** this repository has no automated backup or backup-encryption pipeline. Backup encryption and retention must not be assumed.

### On the device

- The SQLite database is wrapped by **SQLCipher** (AES-256-CBC, page-level).
- The DB key is generated once on first launch (256-bit), then wrapped by the OS keychain:
  - iOS: Keychain with `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`.
  - Android: Keystore (StrongBox where available), AES-GCM wrap.
  - macOS / Windows / Linux: Keychain / DPAPI / libsecret.
- App startup unlocks the keychain item (optionally gated by biometrics) and opens the DB.
- Detailed schema and lifecycle in [local-storage.md](../tech/local-storage.md).

---

## Authentication & sessions

- Phone-number based, with one-time codes delivered over SMS.
- Codes are 6 digits, rate-limited per phone and per IP, expire in 5 minutes, single-use.
- On success: JWT access token (short-lived, e.g. 15 minutes) + opaque refresh token (rotated on every use, family-tracked to detect theft).
- Session tokens stored hashed on the server (`SHA-256`); only the bearer holds the original.
- Logout invalidates the refresh family.

---

## Bridges

There are none, and there will not be. A bridge has to decrypt to translate,
which puts a server in a position to read messages — the one thing this
document says never happens.

The rejected WhatsApp bridge and the full reasoning are in
[decisions/0001](../decisions/0001-no-whatsapp-bridge.md).

---

## Bots

A bot is a participant with its own device keys, not a server feature. It
decrypts on its own machine; the server never does. In **privacy mode** — the
default — a bot only receives slash commands, @mentions of it, replies to it
and interactions with its buttons and forms, sent to it as a separate pairwise
envelope; it cannot open the group's ordinary messages. Reading the whole
group is a separate permission an admin grants explicitly, announced to every
member and shown for as long as it lasts, effective from the next epoch.

Whoever runs a bot can read what that bot receives. The full reasoning and the
threat model are in [decisions/0002](../decisions/0002-bots-and-e2ee.md).

---

## Key rotation

| Material                   | Rotation                           |
|----------------------------|------------------------------------|
| Identity key (device)      | Lifetime of the device             |
| Signed pre-key             | Every 7 days                       |
| One-time pre-keys          | Continuously consumed; client tops up when low |
| Session keys               | Not rotated per message — see above |
| Refresh tokens             | On every use                       |
| `MESSAGE_KEY` (server-side message layer) | No automated rotation process is documented; rotation needs a migration plan |
| TLS certificates           | 90 days (ACME automated)           |

---

## What is *not* protected

We say this aloud so it doesn't surprise anyone:

- **Metadata.** The server sees who messages whom and when. Sealed-sender style mitigations are tracked as a follow-up.
- **When a group event is.** Its start, end, time zone, repetition and reminder, and each person's answer, are in the clear so the server can remind people (#336). What the event is about is encrypted.
- **Group calls with an older app in them.** A group call is encrypted end to end: one phone makes the key and each of the others gets it sealed with the session of messages between the two (`data/call-group-key`). When somebody cannot have it, because their app is from before this or a locked iPhone cannot read its sessions, everybody goes on without one, the SFU can access the audio and video, and the call screen says so. The key lasts as long as the call: whoever leaves could open what was recorded of it after, though they get no more of it.
- **A compromised device while unlocked.** Anyone holding the unlocked phone can read everything; SQLCipher cannot defend against that.
- **Server-side data at rest.** Push tokens are plaintext. The server's `MESSAGE_KEY` is an environment secret, not a KMS/Vault-managed key, and the server can read data protected only by it. Host disk encryption and encrypted backups have not been verified.
- **Media outside encrypted chat uploads.** The server stores uploaded bytes as received; only files encrypted on the client before upload remain unreadable to it.

Do not infer a protection that is not stated here. If a data path is unclear, treat it as unprotected until its implementation is verified.
