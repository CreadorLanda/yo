---
description: 'Post into a group with one HTTP request, and get the group''s events at your own address. No bot to write.'
title: Webhooks without a bot
sidebar_position: 5
---

# Webhooks without a bot

The official **Automations** bot lets a script, a CI system, Zapier or n8n talk to a group without writing a bot. A group admin adds it from **Group info → Bots**, and then:

| Command | |
|---|---|
| `/webhook action:create name:CI` | An address that posts into the group. `avatar:` takes the https address of a JPEG, PNG or WebP of up to 36 KB. |
| `/webhook action:subscribe name:n8n url:https://…` | Sends the group's events to that address. `events:` is `all`, `members`, `mentions` or `buttons`. |
| `/webhook action:list` | The group's webhooks. |
| `/webhook action:log name:CI` | The last 15 deliveries and why any failed. |
| `/webhook action:test name:CI` | Posts a test message, or sends a test event. |
| `/webhook action:regenerate name:CI` | A new address, or a new signing secret. The old one stops working at once. |
| `/webhook action:delete name:CI` | |

A group can have 10 webhooks. The address and the signing secret are shown once, only to the admin who asked.

## Post into a group

```sh
curl https://hooks.zwosocial.com/hooks/ID/TOKEN \
  -H 'Content-Type: application/json' \
  -d '{"text": "Build #128 failed"}'
```

With a card and buttons:

```sh
curl https://hooks.zwosocial.com/hooks/ID/TOKEN \
  -H 'Content-Type: application/json' \
  -d '{
    "text": "Build #128 failed",
    "card": {
      "title": "main",
      "description": "2 tests failed",
      "color": "danger",
      "fields": [{"name": "Branch", "value": "main", "inline": true}]
    },
    "buttons": [
      {"label": "Open", "url": "https://ci.example.com/128"},
      {"label": "Run again", "id": "retry", "style": "primary"}
    ]
  }'
```

| Field | |
|---|---|
| `text` | Up to 4000 characters. Needed unless there is a `card`. |
| `card.title`, `card.description` | Up to 256 and 2000 characters. |
| `card.fields` | Up to 10, each with `name` (80), `value` (1024) and optionally `inline`. |
| `card.color` | `primary`, `success`, `warning`, `danger` or `info`. |
| `buttons` | Up to 5. Each has a `label` (80) and either an https `url`, or an `id` (up to 40 letters, digits, `_`, `.`, `-`) with an optional `style`: `primary`, `secondary` or `danger`. |

A button with an `id` sends a `button.clicked` event to the group's outgoing webhooks. Every message shows the webhook's name and the Automations bot as its author.

### Answers

| Status | Meaning |
|---|---|
| `200` | Posted: `{"ok": true, "message_id": 123}` |
| `202` | Taken, but slow to send. Do not send it again. |
| `400`, `415` | Not JSON, or not sent as `application/json` |
| `404` | Wrong, regenerated or deleted address |
| `410` | The bot can no longer post in this group |
| `413` | Larger than 64 KB |
| `422` | A field is wrong; `detail` says which |
| `429` | Too many messages. Wait `Retry-After` seconds. A group takes 20 a minute, over all its webhooks. |
| `502`, `503` | Could not be posted now. Try again later. |

## Get the group's events

Each event is a `POST` with this body:

```json
{"id": 42, "type": "button.clicked", "chat_id": "…", "data": {"button_id": "retry", "message_id": 123, "webhook": {"id": "…", "name": "CI"}, "from": {"id": "…", "username": "ana", "name": "Ana"}}, "created_at": "2026-12-25T12:00:00.000Z"}
```

| Type | When | `data` |
|---|---|---|
| `member.joined`, `member.left` | someone joined or left | `user` |
| `mention` | someone wrote a message that mentions the bot | `text`, `message_id`, `from` |
| `button.clicked` | someone clicked a button a webhook of this group posted | `button_id`, `message_id`, `webhook`, `from` |
| `ping` | `/webhook action:test` | `message` |

The rest of the conversation is never sent.

Requests are signed exactly like [bot webhooks](./events.md#webhooks), with the same headers, so the same check works. In a shell:

```sh
# $TIMESTAMP and $SIGNATURE are the X-ZwoSocial-Timestamp and X-ZwoSocial-Signature
# headers, and body.json is the body exactly as it arrived.
expected="sha256=$({ printf '%s.' "$TIMESTAMP"; cat body.json; } | openssl dgst -sha256 -hmac "$SECRET" -r | cut -d' ' -f1)"
[ "$expected" = "$SIGNATURE" ] && echo valid
```

Reject a timestamp more than 5 minutes from your clock. The address must be `https` on the public internet, and redirects are not followed. Any `2xx` within 10 s counts as delivered. A failure is tried again after 10 s, 30 s, 2 min, 10 min and 1 h, with the same `id`. A webhook takes 60 events a minute; the rest are dropped and the log says so.

## Privacy

What you post is encrypted by the bot before it reaches ZwoSocial's server, which never sees it. The bot itself reads it, as any bot reads what it handles, and keeps none of it: the log holds only times and results. Treat the address like a password, because anyone who has it can post.
