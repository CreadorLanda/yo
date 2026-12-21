# Admin panel API

The team's admin panel ([CreadorLanda/ZwoAdminPainel](https://github.com/CreadorLanda/ZwoAdminPainel)) is a separate web app. It signs in like any client (`/api/auth/start`, `/api/auth/verify` with `platform: "web"`, then `/api/auth/pin/verify` if the account has a PIN) and then calls `/api/admin/*`. Code: `server/internal/modules/admin`. Migration: `0096_admin_panel`.

## Who may use it

`users.staff_role` is `owner`, `admin`, `moderator` or NULL. Every `/api/admin` route reads the role from the database on each request, so a change takes effect at once. Anyone off the team, and any bot token, gets `404`.

| Role | May |
|---|---|
| moderator | read the overview, the lists and the audit log |
| admin | also change verification, except the official badge |
| owner | also grant or remove the official badge, and name the team |

An owner cannot change their own role, and the team always keeps one owner (`409 last_owner`).

The first owner is named by hand, once, in the database:

```sql
UPDATE users SET staff_role = 'owner' WHERE username = '<your username>';
```

The panel's origin must be in `CORS_ALLOWED_ORIGINS`.

## Verification

`users.verification`, `channels.verification` and `bots.verification` are one of `none`, `verified` (a confirmed person), `brand` (company, shop, media), `institution` (government, school, hospital, NGO) or `official` (ZwoSocial itself). The `verified` flag that channels and bots already had stays, and the module keeps it equal to `verification <> 'none'`, so today's app keeps showing its tick.

## Routes

| Method and path | Body or query | Answer |
|---|---|---|
| `GET /admin/me` | | the member: `id`, `username`, `display_name`, `role` |
| `GET /admin/stats` | | totals, people new in 24 h and 7 days, active in 24 h, verified counts, `signups` per day for 14 days (UTC) |
| `GET /admin/users` | `q`, `verification`, `staff=1`, `limit` (≤100), `offset` | `{items, total}`; `q` matches username, name or id |
| `GET /admin/channels` | `q`, `verification`, `limit`, `offset` | `{items, total}` with member count and owner |
| `GET /admin/bots` | `q`, `verification`, `limit`, `offset` | `{items, total}` with owner |
| `GET /admin/audit` | `limit`, `offset` | `{items, total}`, newest first |
| `PATCH /admin/{users,channels,bots}/:id/verification` | `{verification, note?}` | `204` |
| `PATCH /admin/users/:id/staff-role` | `{role}` (`""` takes them off the team) | `204` |

Every change writes a row to `admin_audit` in the same transaction: who, what, on what, from and to, and the note.
