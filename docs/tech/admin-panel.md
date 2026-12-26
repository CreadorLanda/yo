# Admin panel API

The team's admin panel ([CreadorLanda/ZwoAdminPainel](https://github.com/CreadorLanda/ZwoAdminPainel)) is a separate web app. It signs in like any client (`/api/auth/start`, `/api/auth/verify` with `platform: "web"`, then `/api/auth/pin/verify` if the account has a PIN) and then calls `/api/admin/*`. Code: `server/internal/modules/admin`. Migration: `0096_admin_panel`.

## Who may use it

`users.staff_role` is `owner`, `admin`, `moderator` or NULL. Every `/api/admin` route reads the role from the database on each request, so a change takes effect at once. Anyone off the team, and any bot token, gets `404`.

| Role | May |
|---|---|
| moderator | read the overview, the lists, the audit log and the review of creators |
| admin | also change verification, except the official badge, and decide about what creators send |
| owner | also grant or remove the official badge, and name the team |

An owner cannot change their own role, and the team always keeps one owner (`409 last_owner`).

The first owner is named by hand, once, in the database:

```sql
UPDATE users SET staff_role = 'owner' WHERE username = '<your username>';
```

The panel's origin must be in `CORS_ALLOWED_ORIGINS`.

## Verification

`users.verification`, `channels.verification` and `bots.verification` are one of `none`, `verified` (a confirmed person), `brand` (company, shop, media), `institution` (government, school, hospital, NGO) or `official` (ZwoSocial itself). The `verified` flag that channels and bots already had stays, and the module keeps it equal to `verification <> 'none'`, so today's app keeps showing its tick.

The app reads the kind from the API: `verification` on a user (`/users/me`, `/users/by-username`, `/users/search`), a channel and a bot, and `peer_verification` on a direct chat (absent when the peer has none; a bot's comes from its bots row). It draws each kind as its own badge. A tap opens a sheet that explains what it means, with "Learn more" to the site's article (`badgeArticleUrl` in `mobile/data/verification.ts`: `/pt/artigos/verificados/` and `/articles/verified/`). The badge also shows in a contact's details. An app talking to a server from before this falls back to `verified` and shows the plain blue badge.

## Routes

| Method and path | Body or query | Answer |
|---|---|---|
| `GET /admin/me` | | the member: `id`, `username`, `display_name`, `role` |
| `GET /admin/stats` | | totals, people new in 24 h and 7 days, active in 24 h, verified counts, `signups` per day for 14 days (UTC) |
| `GET /admin/users` | `q`, `verification`, `staff=1`, `limit` (≤100), `offset` | `{items, total}`; `q` matches username, name or id |
| `GET /admin/channels` | `q`, `verification`, `limit`, `offset` | `{items, total}` with member count and owner |
| `GET /admin/bots` | `q`, `verification`, `limit`, `offset` | `{items, total}` with owner |
| `GET /admin/audit` | `limit`, `offset` | `{items, total}`, newest first |
| `GET /admin/bot-requests` | `status` (`pending` by default, `approved`, `rejected`, `withdrawn`), `limit`, `offset` | `{items, total}`: bots asking for the badge, the oldest waiting first, with the developer's details, contact, scopes, commands, groups and earlier rejections |
| `POST /admin/bot-requests/:id/decision` | `{approve, checklist, reason?, verification?}`; admins | `204`; `409 request_not_pending`, `400 checklist_incomplete`, `400 reason_required` |
| `PATCH /admin/{users,channels,bots}/:id/verification` | `{verification, note?}` | `204` |
| `PATCH /admin/users/:id/staff-role` | `{role}` (`""` takes them off the team) | `204` |
| `GET /admin/billing/prices` | | `{prices}` |
| `PUT /admin/billing/prices` | `{prices: [{verification, currency, monthly_minor}]}` (0 stops selling); owners | `{prices}` |
| `GET /admin/billing/revenue` | | per currency: this month, last month, total, MRR; 12 months; by badge; active paid badges; expiring in 7 days; pending references; whether ProxyPay is on |
| `GET /admin/billing/payments` | `status`, `limit`, `offset` | `{items, total}`, newest first |
| `GET /admin/billing/renewals` | `days` (14) | `{items}`: paid badges ending within `days`, or in their grace period |
| `POST /admin/billing/payments/:id/cancel` | | `204`; `409 not_pending` if it is not pending |
| `POST /admin/{users,channels,bots}/:id/payment-reference` | `{verification, months}` | `201 {payment, entity}`; `400 not_sold`, `503 payments_unavailable` |
| `POST /admin/{users,channels,bots}/:id/payments` | `{verification, months, amount_minor, currency, reference?, note?}` | `201` the payment |
| `POST /webhooks/proxypay` | ProxyPay's payment, signed | `200`, `401` |
| `GET /admin/creations/queue` | `state` (`review`, `sample`), `limit`, `offset` or `before` | `{items, total, next}`, the oldest first |
| `GET /admin/creations/versions/:build` | | manifest, findings, what changed, and a seal to run it for a day |
| `POST /admin/creations/versions/:build/decision` | `{approve, reason, checklist?}` | `204`; `400 reason_needed`, `409 wrong_state` if somebody was first |
| `POST /admin/creations/:id/off`, `…/on` | `{build?, reason}`, `{build?}` | `204` |
| `POST /admin/creations/:id/featured` | `{featured}` | `204` |
| `GET /admin/creations/reports` | `state` (`open`, `closed`), `limit`, `offset` or `before` | `{items, total, next}` |
| `POST /admin/creations/reports/:id/close` | `{outcome: "nothing" \| "off" \| "strike", note}` | `204` |
| `GET /admin/creations/answers` | `state` (`open`, `closed`), `limit`, `offset` or `before` | `{items, total, next}`: what creators say back |
| `POST /admin/creations/answers/:id/close` | `{note}`, which the creator reads | `204`; `400 reason_needed`, `409 wrong_state` if somebody was first |
| `GET /admin/creators` | `q`, `limit`, `offset` | `{items, total}`, the ones with strikes first |
| `POST /admin/creators/:id/strike`, `…/close`, `…/open` | `{reason}` | `204` |
| `GET`, `POST /admin/creators/guests`, `DELETE …/:user_id` | `{username}` | who may become a creator while `CREATORS_OPEN` is false |

Every change writes a row to `admin_audit` in the same transaction: who, what, on what, from and to, and the note.

## What creators send (#753, #754)

Code: `server/internal/modules/creators` (`review.go`). The rules of the review are in [creators.md](creators.md), section 4.8.

- **The queue.** `review` has what waits for a person: every first version, and every one that asks for more, changes its name or has something to look at that was not there. `sample` has what went out by the automatic checks alone, to be looked at after. Taking a version from either is one decision, and the second person to decide gets `409 wrong_state`.
- **Running it.** The answer for one version has a seal for a test, good for a day, and its address. The app of whoever reviews runs it in the same isolation as anything else, with the console and the frames at hand.
- **A no** needs a reason, and the creator reads it word for word. A no to a sample takes that version off every phone, because it is out already.
- **Off** puts a version, or everything with that id, on the signed list that phones ask for when they start and every six hours. `on` takes it back, and each version is what it was before. The games of the team are not switched off here: they come with the server.
- **Strikes.** The third one closes the account: its computers are signed out and what it made is switched off. Opening it again gives back what went off with it, and leaves it one strike from closing.
- **One's own.** An admin does not decide about what they made themselves. An owner may.

Every change writes `creation_*` or `creator_*` in the same `admin_audit`, with `target_type` `creation` or `creator`. A creation has no UUID, so `target_id` is made from its id and `target_label` is the id itself.

## Paid verification

The `verified`, `brand` and `institution` badges can be sold by the month (migration `0097_verification_billing`). The official badge never is. A badge the team gives from the panel's badge dialog without a payment is free and does not run out; changing a badge by hand clears any paid end date.

- **Prices.** `verification_prices` holds a monthly price per badge and currency (`AOA`, `USD`), in minor units (cêntimos, cents). Only owners set them. A badge with no price in a currency is not sold in it.
- **Multicaixa reference (AOA).** An admin asks for a reference for a person, channel or bot and a number of months (1 to 12). The server reserves a reference number at ProxyPay, stores a `pending` payment, and returns the entity, reference and amount to send to whoever pays. The reference can be paid for `PROXYPAY_REFERENCE_DAYS` days (7 by default).
- **Payment.** ProxyPay posts each payment to `POST /api/webhooks/proxypay`, signed in `X-Signature` (hex HMAC-SHA256 of the body, keyed with the API key); an unsigned or badly signed body gets `401`. Every 5 minutes the server also reads ProxyPay's list of payments it has not acknowledged, so a lost callback is caught. A payment is matched by our payment id (sent in the reference's `custom_fields`) or by the reference number, applied once (by ProxyPay's payment id), and then acknowledged. One that matches nothing, or whose amount is not the amount the reference was made for, is logged and left in ProxyPay's list for a team member to handle; no badge is granted for it.
- **Manual payment (AOA or USD).** An admin records a payment received some other way (a transfer, dollars) with its amount, currency and receipt. It applies at once.
- **Period.** Paying for the badge a target already has extends it from where it runs out; any other badge starts now. The badge carries `verification_expires_at`. Three days after that date (the grace period) the server takes it off and writes `verification_expired` to the audit log. Unpaid references are marked `expired` the day after their last day. A reference paid late is still counted.
- **Audit.** Each payment writes `verification_paid` (actor `proxypay`, or the team member for a manual one) with the amount, currency, months and new end date.

Without `PROXYPAY_API_KEY`, references answer `503 payments_unavailable` and the webhook is not mounted; manual payments and the numbers still work.

| Variable | What |
|---|---|
| `PROXYPAY_API_KEY` | ProxyPay API key; turns references and the webhook on |
| `PROXYPAY_ENTITY` | the account's Multicaixa entity number, shown with each reference |
| `PROXYPAY_SANDBOX` | `1` uses ProxyPay's sandbox |
| `PROXYPAY_REFERENCE_DAYS` | days a reference can be paid (default 7) |

In ProxyPay's back office, point the payment callback at `https://<api host>/api/webhooks/proxypay`.

The ProxyPay calls (`POST /reference_ids`, `PUT /references/{id}`, `DELETE /references/{id}`, `GET /payments`, `DELETE /payments/{id}`, the `Token` header and the `application/vnd.proxypay.v2+json` media type) follow ProxyPay's API v2 as public client libraries use it. Try them against a sandbox account before going live.

## Reviewing bots (#327)

Approving needs every item of the checklist: `identity` (the developer is who they say), `privacy_policy` (it opens and is about this bot), `works` (the bot answers and does what it says), `scopes` (it asks for no more than it needs) and `no_confusion` (its name and picture do not pass for someone else). Refusing needs a `reason`, which the owner reads. The owner is never told who decided.

Approval gives `verified`, or the badge named in `verification`; a bot that already has a badge keeps it, with its end date. Only an owner of the team gives or changes `official`. An admin cannot decide on a bot of their own. Each decision is one `bot_request_approved` or `bot_request_rejected` line in the audit log, with the checklist and the reason.
