# 0004 — Ed25519 identity signing for signed pre-keys

**Decided:** 2026-12-25 · **Status:** accepted · **Issue:** #760

The signed pre-key used to carry a MAC keyed by the X25519 identity secret.
A peer could not verify that MAC, so a hostile server could swap the SPK and
the initiator would still derive a session.

## Decision

Each device holds two long-lived keys:

- **X25519 identity** — Diffie-Hellman, envelope `ik` and safety number.
- **Ed25519 identity** — signs the signed pre-key public key. Published in
  the same `identity_key` field as `X25519 || Ed25519` (64 bytes). The
  server still stores opaque bytes.

The initiator verifies the signature before X3DH and refuses an empty,
truncated or invalid signature.

The safety number takes the X25519 half of each person, in order, and not
"mine first": two people read it to each other, so both phones have to show
the same one. Whoever received the first message knows only the half of the
other that an envelope carries.

## Living with earlier versions

- **Old app → updated person.** The old app reads `identity_key` as a 32-byte
  X25519 key: given 64 it cannot seal anything, and opening the chat drops the
  session because the identity "changed". So `GET …/keys` and `GET …/identity`
  return only the X25519 half, and the whole key to whoever asks with
  `?identity=signed` (this app and the SDKs). The server has to be updated
  before the app goes out.
- **Updated app → person on the old app.** A chat that has a session goes on.
  A new one is refused until the other person updates and opens the app, and
  the app says so (`peer_outdated`) instead of "encryption failed".
- **Sessions that already exist** know only the X25519 half. The same half is
  the same person: the session stays, learns the whole identity, and from then
  on the signing half counts for the warning too.

## Repeated messages

The window of counters already opened is per sender and per root key, because
counters start over with each root, and it lives in the encrypted database and
not in the session record, which has to fit in the keychain's 2048 bytes.
Group keys fetched from the server do not go through the window: they may have
been sealed many messages earlier.

This Ed25519 key is only for E2EE identity. Gallery / mod package signatures
(#753) use a separate key hierarchy and must never reuse this one.

## Logout

Explicit logout (and a different account signing in after a server-ended
session) clears device keys, pairwise sessions, the secrets table, the
database file and the SQLCipher key, in that order: a new key over the old
file opens nothing. A session the server ended keeps local material so the
same person can return.
