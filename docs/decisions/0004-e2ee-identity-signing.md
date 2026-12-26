# 0004 — Ed25519 identity signing for signed pre-keys

**Decided:** 2026-12-25 · **Status:** accepted · **Issue:** #760

The signed pre-key used to carry a MAC keyed by the X25519 identity secret.
A peer could not verify that MAC, so a hostile server could swap the SPK and
the initiator would still derive a session.

## Decision

Each device holds two long-lived keys:

- **X25519 identity** — Diffie-Hellman, envelope `ik`, safety-number input
  together with the signing half.
- **Ed25519 identity** — signs the signed pre-key public key. Published in
  the same `identity_key` field as `X25519 || Ed25519` (64 bytes). The
  server still stores opaque bytes.

The initiator verifies the signature before X3DH and refuses an empty,
truncated or invalid signature.

This Ed25519 key is only for E2EE identity. Gallery / mod package signatures
(#753) use a separate key hierarchy and must never reuse this one.

## Logout

Explicit logout (and a different account signing in after a server-ended
session) clears device keys, pairwise sessions, the secrets table and the
SQLCipher key. A session the server ended keeps local material so the same
person can return.
