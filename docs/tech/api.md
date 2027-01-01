# 📡 API Specifications

> Complete REST API documentation for ZwoSocial.

---

## Base URL

```
Production: https://yo.alexandrelanda.com
Development: http://localhost:3000
```

## Authentication

### JWT Tokens

```http
Authorization: Bearer <jwt_token>
```

### Token Response

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIs...",
  "expires_in": 3600
}
```

---

## Endpoints

### 1. Authentication

#### Rate limits and request size

Abuse protection, all answering `429` (with `Retry-After`) unless noted:

- `POST /auth/start`: 5 codes a minute and 10 an hour per phone number, 40 per 10 minutes per IP address (a mobile operator puts many people behind one), and a global budget of `SMS_MAX_PER_HOUR` codes (default 500, `0` disables) so a script walking many numbers cannot run up the SMS bill.
- `POST /auth/verify`: 120 attempts per 10 minutes per IP address, on top of the per-number attempt limit. An `email` of another account answers `409 credential_unavailable` and leaves the phone code valid, so the same code can be sent again without it. If the email code cannot be sent, the sign-in still succeeds, with `email_verification.sent` false.
- A limit per IP address answers `429 {error: "rate_limited", scope: "network", retry_after: <seconds>}`: `scope` tells it from a limit on the person.
- Authenticated writes (`POST`, `PUT`, `PATCH`, `DELETE`): 300 a minute per account. Reads are not limited, except `GET /users/by-username/:username/keys`: 30 a minute per caller for people they share no chat with, 600 a minute for the others, and 10 per 10 minutes per caller→target. Over that limit: `429 {error: "rate_limited"}` with `Retry-After`. After 40 bundles of the same person in 10 minutes, the next ones go without a `one_time_pre_key`, as when there are none left: nobody is refused because of what others asked for. If Redis is down the same ceilings are kept in process memory.
- `GET /users/by-username/:username/keys` and `/identity` honour `username_public` and blocks (either direction): the caller may look up their own handle, a public username, or someone they share a chat with (pending or active). A block wins. An unknown handle, a private username the caller may not see, a block, and a user with no published bundle all answer the same `404 {error: "not_found"}`.
- `POST /users/keys/identities` `{user_ids}` (up to 500) → `{identities: [{user_id, identity_key}]}`: `/identity` for the members of a group in one request. Only people in a chat with the caller, and never across a block; the others are left out. 30 every 10 minutes per caller. `?identity=signed` as in `/identity`. When somebody publishes another identity, the people of their chats get `keys.changed` `{user_id}` over the websocket.
- JSON request bodies are capped at 1 MiB (`413 payload_too_large`); uploads keep their own limit.

Per-IP limits read the client address from `X-Forwarded-For`, which the server only trusts from `TRUSTED_PROXIES`. Behind Caddy, set `TRUSTED_PROXIES=127.0.0.1,::1`, otherwise every client looks like the proxy and shares one limit. In prod the process refuses to start if `TRUSTED_PROXIES` is unset; an explicitly empty value is allowed and means trust no proxy (direct bind). If the list is empty in prod, the server logs an error at start-up because per-IP limits cannot tell clients apart behind a proxy.

#### Publishing once

`POST /posts`, `POST /stories` and `POST /channels/:id/posts` take an optional `client_id` (up to 64 characters), a name that the phone gives before it has the server's. The same author and the same name are the same thing: a second request publishes nothing, tells nobody again, and answers with what is there. In a channel the name is of that channel.

`GET /posts/sent/:client_id`, `/stories/sent/:client_id` and `/channels/:id/posts/sent/:client_id` say whether it arrived, for a phone that never got the answer: the publication, or `404`. A story that was published and has expired is `410 {error: "story_over"}`, here and on a second `POST`.

---

#### POST /auth/register

Register a new user.

```http
POST /api/auth/register
Content-Type: application/json
```

**Request:**

```json
{
  "phone": "+5511999999999",
  "password": "securePassword123",
  "display_name": "John Doe",
  "device_id": "device_abc123"
}
```

**Response (201):**

```json
{
  "user": {
    "id": "uuid",
    "phone": "+5511999999999",
    "display_name": "John Doe",
    "username": null,
    "username_discoverable": null,
    "created_at": "2026-05-14T12:00:00Z"
  },
  "token": "eyJhbGci...",
  "refresh_token": "eyJhbGci..."
}
```

**Username (Optional):**

```json
{
  "phone": "+5511999999999",
  "password": "securePassword123",
  "display_name": "John Doe",
  "username": "johndoe",
  "username_discoverable": true
}
```

---

#### POST /auth/login

Login with phone and password.

```http
POST /api/auth/login
Content-Type: application/json
```

**Request:**

```json
{
  "phone": "+5511999999999",
  "password": "securePassword123",
  "device_id": "device_abc123"
}
```

**Response (200):**

```json
{
  "user": {
    "id": "uuid",
    "phone": "+5511999999999",
    "display_name": "John Doe"
  },
  "token": "eyJhbGci...",
  "refresh_token": "eyJhbGci..."
}
```

---

#### POST /auth/refresh

Refresh access token.

```http
POST /api/auth/refresh
Content-Type: application/json
```

**Request:**

```json
{
  "refresh_token": "eyJhbGci..."
}
```

**Response (200):**

```json
{
  "token": "eyJhbGci...",
  "refresh_token": "eyJhbGci...",
  "expires_in": 3600
}
```

A refresh token works once. If the answer is lost on the way, the phone still holds the old one and sends it again: as long as nothing was done with the session it had been exchanged for, the server hands out new tokens. If that session was used, somebody else holds a copy, and the whole session is revoked. `401 invalid_refresh` means the session is over for good, and is the only answer the app takes that way: it signs the person out, says so, and keeps the messages stored on the phone.

---

### 2. Users

#### GET /users/me

Get current user profile.

```http
GET /api/users/me
Authorization: Bearer <token>
```

**Response (200):**

```json
{
  "id": "uuid",
  "phone": "+5511999999999",
  "email": "john@example.com",
  "username": "johndoe",
  "username_discoverable": true,
  "display_name": "John Doe",
  "avatar_url": "https://cdn.yo.alexandrelanda.com/avatars/abc.jpg",
  "bio": "Hello! 👋",
  "status": "online",
  "last_seen_at": "2026-05-14T12:00:00Z",
  "look": "1.s2h7k0f3t8b0o4w5n10.D9553F.F1E7D2",
  "look_turn": 3
}
```

`username_pending` is `true` while the account still has the name that the server gave it, and is not there once its owner chose one with `PATCH /users/me`. The app then goes on with the sign-up.

`look` is the character of the person in 3D games ([worlds.md](worlds.md), 5.1), and is not there while they have made none. It is only in the answers about oneself: another person's profile never has it. `PATCH /users/me` with `{"look": "…"}` changes it, `""` takes it away, and what is not a look is `422 invalid_look`. `look_turn` goes up by one with each change, and `PATCH` takes it too: one more than the last that the phone knows of. A turn that is taken is `409 { "error": "older", "look", "look_turn" }` with the one that stays, so a phone that was away does not undo what another one made since. Without `look_turn`, as apps from before send it, the change takes the next turn.

---

#### PUT /users/me

Update current user profile.

```http
PUT /api/users/me
Authorization: Bearer <token>
Content-Type: application/json
```

**Request:**

```json
{
  "display_name": "John Doe",
  "bio": "Software developer",
  "avatar_url": "https://cdn.yo.alexandrelanda.com/avatars/new.jpg"
}
```

**Response (200):**

```json
{
  "id": "uuid",
  "display_name": "John Doe",
  "bio": "Software developer",
  "avatar_url": "https://cdn.yo.alexandrelanda.com/avatars/new.jpg"
}
```

---

#### PUT /users/me/username

Update username settings.

```http
PUT /api/users/me/username
Authorization: Bearer <token>
Content-Type: application/json
```

**Request:**

```json
{
  "username": "johndoe",
  "username_discoverable": true
}
```

**Response (200):**

```json
{
  "username": "johndoe",
  "username_discoverable": true
}
```

---

#### GET /users/search

Search users by username or display name.

```http
GET /api/users/search?q=john&limit=20
Authorization: Bearer <token>
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `q` | string | required | Search query |
| `limit` | int | 20 | Max results |
| `offset` | int | 0 | Pagination offset |

**Response (200):**

```json
{
  "users": [
    {
      "id": "uuid",
      "username": "johndoe",
      "display_name": "John Doe",
      "avatar_url": "https://cdn.yo.alexandrelanda.com/avatars/abc.jpg",
      "username_discoverable": true
    },
    {
      "id": "uuid2",
      "username": "johnsmith",
      "display_name": "John Smith",
      "username_discoverable": true
    }
  ],
  "total": 2
}
```

---

### 3. Chats

#### POST /chats

Create a new chat (direct or group).

```http
POST /api/chats
Authorization: Bearer <token>
Content-Type: application/json
```

**Direct Chat:**

```json
{
  "type": "direct",
  "participants": ["user_uuid_2"]
}
```

**Group:**

```json
{
  "type": "group",
  "name": "Family Group",
  "description": "Family chat",
  "participants": ["user_uuid_2", "user_uuid_3"],
  "avatar_url": "https://cdn.yo.alexandrelanda.com/groups/family.jpg"
}
```

**Response (201):**

```json
{
  "id": "chat_uuid",
  "type": "group",
  "name": "Family Group",
  "participants": ["user_uuid_1", "user_uuid_2", "user_uuid_3"],
  "created_at": "2026-05-14T12:00:00Z"
}
```

---

#### GET /chats

List chats for current user.

```http
GET /api/chats?limit=20&offset=0
Authorization: Bearer <token>
```

**Response (200):**

```json
{
  "chats": [
    {
      "id": "chat_uuid",
      "type": "direct",
      "participants": [...],
      "last_message": {
        "content": "Hello!",
        "created_at": "2026-05-14T12:00:00Z"
      }
    }
  ],
  "total": 15
}
```

---

#### GET /chats/:id

Get chat details.

```http
GET /api/chats/chat_uuid
Authorization: Bearer <token>
```

---

### 4. Messages

#### POST /chats/:id/messages

Send a message to a chat.

```http
POST /api/chats/chat_uuid/messages
Authorization: Bearer <token>
Content-Type: application/json
```

**Text Message:**

```json
{
  "content": "Hello! 👋",
  "content_type": "text"
}
```

**Image Message:**

```json
{
  "content": "https://cdn.yo.alexandrelanda.com/media/abc.jpg",
  "content_type": "image",
  "thumbnail": "https://cdn.yo.alexandrelanda.com/thumbs/abc.jpg"
}
```

**Response (201):**

```json
{
  "id": "message_uuid",
  "chat_id": "chat_uuid",
  "sender_id": "user_uuid",
  "content": "Hello! 👋",
  "content_type": "text",
  "created_at": "2026-05-14T12:00:00Z"
}
```

Optional `client_msg_id` (up to 64 characters): the id the device gave the message. Sending the same one again from the same sender in the same chat returns the stored message, with no second `message.new` or push, so a retry after a lost response cannot duplicate it. Longer ids are `400 invalid_client_msg_id`.

---

#### View once and limited views

A message sent with `view_limit: N` (photo, video or voice message; `1` is "view once") can be opened N times by each recipient, counted per person, also in groups. Listing a chat never uses a view: the client calls `POST /chats/:id/messages/:message_id/open` when the person opens it, which returns `{view_limit, views_left}`, or `410 views_exhausted` once they are spent. The message's file (`GET /api/media/:id/file`) stays closed to a recipient until they open it. After the last allowed open it stays readable for two minutes (time for the app to fetch what it just opened), then closes. Downloading without recording an open is refused. The sender keeps access, and so does every recipient with views left.

Linking a file to a message (`media_ids`) gives it its full time on the server again (`MEDIA_TTL`, 30 days unless set), so one forwarded near its end lasts in the new chat as long as one just sent. The sender must still be able to read it: a file that is gone or not theirs to see answers `400 invalid_media_reference`.

#### GET /chats/:id/messages

Get messages from a chat.

```http
GET /api/chats/chat_uuid/messages?limit=50&before=message_uuid
Authorization: Bearer <token>
```

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `limit` | int | Max messages (default: 50) |
| `before` | string | Cursor for pagination |
| `after` | string | Get messages after cursor |

**Response (200):**

```json
{
  "messages": [
    {
      "id": "message_uuid",
      "chat_id": "chat_uuid",
      "sender_id": "user_uuid",
      "content": "Hello!",
      "content_type": "text",
      "created_at": "2026-05-14T12:00:00Z",
      "read_at": "2026-05-14T12:01:00Z"
    }
  ],
  "pagination": {
    "next": "message_cursor",
    "has_more": true
  }
}
```

`before=<id>` returns the page of older messages; `after=<id>` returns the oldest page of messages newer than that id (newest first inside the page), for a client catching up after being offline: repeat with the highest id received until the page comes back empty.

Each message carries `delivered_to`, `read_by` and `recipients` (the other members, bots not counted); in a group the ticks mean everyone only when the counts reach `recipients`. The `receipt` realtime event carries the same three counts in a group.

In the chat list, a direct chat carries `peer_online` and `peer_last_seen_at` (only while offline) when the viewer may see them; both are absent when either person hides last seen or is in ghost mode. The realtime event `presence` (`{user_id, online, last_seen_at?}`) is sent to contacts when someone's first socket opens, and eight seconds after their last one closes.

---

#### DELETE /chats/:id/messages/:message_id

Delete one of your own messages for everyone. It takes no body. Everyone in the chat gets the `message.deleted` realtime event.

```http
DELETE /api/chats/chat_uuid/messages/184
Authorization: Bearer <token>
```

---

#### PUT /chats/:id/messages/:message_id/card

Put the link card in one of your own messages that went before the card was ready. The body is the whole message sealed again, with the card inside it; the server cannot read it.

```json
{ "content": "soc1.…" }
```

Returns the message, now with `card_at`; `edited_at` does not change. Everyone in the chat gets the `message.edited` realtime event with that message, and nobody is notified again. `card_at` with no `edited_at` tells an app that only the card is new: it keeps the words it had.

A message takes one card, within 24 hours, while nobody has edited it: `409 card_not_taken` otherwise, and also for anything that is not a text. `403` for someone else's message, `404` for one that was deleted. The server learns from this call that the message has a link, but not which one.

---

#### POST /chats/:id/messages/hide

Delete messages for the caller only: anyone's messages, 1 to 500 ids of this chat. The others keep them and are not told. A hidden message is gone from the caller's thread, chat list preview and unread count on every device, and their open devices get the `message.hidden` realtime event (payload `{message_ids}`).

```http
POST /api/chats/chat_uuid/messages/hide
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{ "message_ids": [184, 186] }
```

Returns `204`, or `404` when none of the ids belong to the chat. It is an endpoint of its own, and not an option of `DELETE`, because a server that did not know the option would delete the message for everyone.

`POST /chats/:id/clear` empties the caller's copy of the whole chat the same way: messages up to that moment are no longer returned to them.

---

#### POST /chats/:id/messages/:message_id/reactions

Add reaction to a message.

```http
POST /api/chats/chat_uuid/messages/message_uuid/reactions
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "reaction": "❤️"
}
```

#### POST /chats/:id/messages/:message_id/star

Star a message for the authenticated participant. This operation is
idempotent and returns `204 No Content`.

#### DELETE /chats/:id/messages/:message_id/star

Remove the authenticated participant's star from a message. This operation
is idempotent and returns `204 No Content`. Message history includes
`is_starred` for the requesting participant.

---

### 5. WebSocket (Real-time)

#### Connect

```javascript
// WebSocket URL
const ws = new WebSocket('wss://yo.alexandrelanda.com/ws?token=YOUR_TOKEN');
```

#### Events

**Incoming:**

| Event | Payload |
|-------|---------|
| `message.new` | `{chat_id, message}` |
| `message.update` | `{message_id, content}` |
| `message.delete` | `{message_id}` |
| `typing.start` | `{chat_id, user_id}` |
| `typing.stop` | `{chat_id, user_id}` |
| `chat.read` | `{chat_id, user_id}` |
| `import.answered` | `{message_id, user_id, is_ours, ours, not_ours}` |
| `chat.shared` | `{seq, sender_id, body, created_at}`: something that the mods of a chat share ([below](#what-the-mods-of-a-chat-share)) |
| `creations.revoked` | `{list, signature, key}`: the signed list of what no phone runs any more changed ([creators.md](creators.md), section 3) |
| `creators.dev` | `{session, turn, kind, name}` or `{session, closed: true}`: what this person tries from their computer has a new turn, or is over |

**Outgoing:**

```javascript
// Send typing indicator
ws.send(JSON.stringify({
  type: 'typing.start',
  chat_id: 'chat_uuid'
}));

// Send read receipt
ws.send(JSON.stringify({
  type: 'chat.read',
  chat_id: 'chat_uuid'
}));
```

---

### 6. Posts and reels

Permanent posts on a profile. A `post` is a carousel of 1 to 10 photos or
videos; a `reel` is exactly one video. Media is uploaded first with
`POST /media/upload`, and the post refers to it by id.

#### Preparing videos (#535)

With `ffmpeg` installed (`FFMPEG_PATH`, else the PATH) the server, in the background and one video at a time, rewrites an uploaded MP4 or QuickTime file with its index first (`-c copy -movflags +faststart`: nothing is re-encoded, only picture and sound are kept, without tags such as the place it was filmed, and `size_bytes` is updated) and writes a poster, served by `GET /media/:id/poster` to whoever may read the video (`404` until it exists, or for anyone else). Without ffmpeg nothing changes. Only MP4/QuickTime is processed, never the opaque bytes of encrypted chat attachments. The input is held to one local MP4 demuxer with every network protocol off and a time limit, because it is a file a stranger sent. The poster and the rewritten file are removed with the video.

### Stories made of several files

One shrunk video over a blurred background, or up to six photos and videos in a grid or scattered, become a single video on the server. Stories with only photos are put together on the phone and never come here.

`GET /media/compose` answers `{available, effects, clips}`: `false` without `ffmpeg`, and the app then offers no layouts for videos and no effects in the camera. `effects` and `clips` are missing from a server older than them. The files go up first as ordinary uploads (`video/mp4`, `video/quicktime` or `image/jpeg`, the caller's own). `POST /media/compose` then says where each one goes:

```json
{
  "width": 720, "height": 1560, "duration_ms": 8000,
  "blur": 0,
  "audio": 0,
  "items": [
    { "media_id": "…", "cx": 360, "cy": 780, "w": 720, "h": 405, "rotation": 0, "radius": 0,
      "crop": { "x": 0, "y": 0, "w": 1, "h": 1 } }
  ]
}
```

Sizes are canvas pixels, `cx`/`cy` the middle of the item, `rotation` degrees clockwise and `crop` the part shown, as fractions of the file. Items are drawn in order. `blur` is the item the background is made of; without it, `color` (`#RRGGBB`). `audio` is the video heard; without it the result is silent. Clips shorter than `duration_ms` (at most five minutes) start over.

`effect` is optional and is drawn over the finished picture, for the effects of the camera:

```json
"effect": {
  "sheets": ["…", "…"],
  "zoom": [[1800, 1], [2220, 1.45], [4580, 1.45], [5000, 1]],
  "focus": { "x": 0.16, "y": 0.42 },
  "dim": [[1800, 0], [2220, 0.45]],
  "layers": [
    { "sheet": 0, "x": 0.09, "w": 0.63, "h": 1.9, "y": [[700, 0.6], [1800, 0.35]],
      "crop": { "x": 0, "y": 0, "w": 1, "h": 1 }, "from_ms": 0, "fade_ms": 0 }
  ]
}
```

`sheets` are one to four `image/png` files of the caller's own, see-through, at most 24 megapixels each. A layer is a part of one of them (`crop`), its place (`x`, `w`, `h` and `y`) as fractions of the frame, seen from `from_ms` on and fading in over `fade_ms`. `y`, `zoom` and `dim` change over time: pairs of milliseconds and value, eased from one to the next and still before the first and after the last. `zoom` (1 to 3) moves in on `focus`, layers included, and `dim` (0 to 1) darkens the picture under them. At most 24 layers, 64 pairs for each value and two minutes of video.

A video filmed in parts (a reel of the camera) is asked for with `clips` in place of the layout. They play one after the other, each filling the frame:

```json
{"width": 720, "height": 1280, "clips": [{"media_id": "…", "speed": 1}, {"media_id": "…", "speed": 3}]}
```

`speed` goes from 0.25 (slow motion) to 4, and voices keep their pitch. Up to 30 clips (`video/mp4` or `video/quicktime`) and three minutes once at their speeds. `items` and `effect` cannot go with them. A clip without sound is silent and the rest is still heard.

The answer is `202 {id, state}`, and `GET /media/compose/:id` tells how it goes: `queued`, `working`, `done` with the finished `media` object, or `failed`. One is made at a time. Jobs are the caller's alone, live in memory for 30 minutes after they end and are lost on a restart (`404 media_compose_not_found`: ask again). Other errors: `400 media_compose_invalid`, `404 media_not_found` for a file that is not the caller's, `429 media_compose_busy`, `501 media_compose_unavailable`. The result carries no metadata from the originals, such as where they were filmed, and one range and matrix of colour (BT.709, limited); clips filmed in HDR are converted.


#### Resumable uploads (#535)

The server gives every request and every answer two minutes. A file has more, by its size: one second for every 24 KB, up to two hours, both ways. An upload that goes a minute without a byte is let go.

A large file is sent in blocks that continue after a break. `POST /media/uploads` `{filename, content_type, size_bytes, width?, height?, duration_ms?}` opens a session (refused up front with `413` if the file could never be accepted, `429` with 6 sessions open; at that limit, any without a byte for 10 minutes give way first, so an app closed halfway does not shut its owner out) and answers `{id, offset: 0, size_bytes, chunk_bytes}` (8 MiB). `PUT /media/uploads/:id?offset=N` with the raw block as the body appends it at exactly `N`: `200 {offset}` on success, `409 {offset}` if the server is somewhere else (so a block whose answer was lost is harmless to send again), `400 {offset}` if the block was cut short (what arrived is kept). `GET /media/uploads/:id` answers where it got. `POST /media/uploads/:id/complete` hands the file to the ordinary upload (same type check, size limit, record and expiry) and answers the media object, `409` if bytes are missing. `DELETE /media/uploads/:id` cancels. Sessions are the caller's alone (another person's id is `404`), last 24 hours and are swept with the rest of the media.

Size limits: `MEDIA_MAX_BYTES` (25 MiB) for everything, `MEDIA_MAX_VIDEO_BYTES` (150 MiB) for video files. Encrypted chat attachments are opaque bytes, so they keep the first. The app uses blocks for files over 6 MiB and falls back to the single request on a server without these routes.

#### POST /posts

```json
{
  "kind": "post",
  "caption": "Sunday",
  "visibility": "contacts",
  "media_ids": ["<media id>", "<media id>"]
}
```

`kind` is `post` or `reel`. `caption` is at most 2200 characters. `media_ids`
are in slide order and must be image or video objects the caller uploaded.

Who sees it, as with a story:

| Field | Meaning |
|-------|---------|
| `visibility` | `contacts` (default: people the author has an active direct chat with), `public`, `close` (the author's close friends, as the list stands when it is read) or `custom` |
| `only_share_with` | User ids. Required with `custom`, and allowed only with it |
| `hide_from` | User ids that never see it, whatever the visibility. Someone on both lists does not see it |

At most 1000 people in each list. The author is taken out of both. The audience
is set when the post is published and does not change afterwards. A block in
either direction hides the post, whatever the lists say.

`stories_hours` is how long it is also among the stories: 1 to 72, clamped, and
24 when left out. It stays on the profile after that.

What people may do, each a boolean:

| Field | Default | Meaning |
|-------|---------|---------|
| `allow_comments` | `true` | People who see it can comment |
| `allow_anonymous_replies` | `false` | They can comment without their name |
| `comments_private` | `false` | Only the author reads all of them; everyone else sees the threads they started |
| `allow_reactions` | `true` | People who see it can react |

Returns `201` with the post:

```json
{
  "id": "…",
  "author_id": "…",
  "author_name": "Ana",
  "author_username": "ana",
  "kind": "post",
  "caption": "Sunday",
  "visibility": "contacts",
  "media": [
    { "id": "…", "kind": "image", "url": "/api/media/…/file", "width": 1080, "height": 1350 },
    { "id": "…", "kind": "video", "url": "/api/media/…/file", "duration_ms": 8200 }
  ],
  "is_own": true,
  "created_at": "2026-11-11T20:00:00Z",
  "stories_until": "2026-11-12T20:00:00Z",
  "allow_comments": true,
  "allow_anonymous_replies": false,
  "comments_private": false,
  "allow_reactions": true,
  "comment_count": 0,
  "reactions": [],
  "my_reactions": []
}
```

`comment_count` counts the comments the caller may read. `reactions` is
`[{emoji, count}]`, the most used first, and empty while reactions are off.
The author also gets `only_count` and `hide_count`, how many people are on each
list, when there are any; nobody else learns that a list exists.

Publishing takes the media off the upload deadline, so it is kept for as long
as a post shows it. Deleting the last post that shows it releases it again.

| Error | Status | Meaning |
|-------|--------|---------|
| `invalid_kind`, `invalid_visibility` | 400 | Unknown value |
| `media_required`, `too_many_media`, `duplicate_media` | 400 | 1 to 10 distinct ids |
| `reel_needs_one_video` | 400 | A reel is exactly one video |
| `unsupported_media_type` | 400 | Not an image or a video |
| `caption_too_long` | 400 | Over 2200 characters |
| `invalid_post_audience` | 400 | `custom` with nobody, `only_share_with` without `custom`, or over 1000 people in a list |
| `media_not_owned` | 403 | An id the caller did not upload, or already expired |

#### GET /posts?author=&kind=&before=&limit=

One page of one author's grid, newest first. `author` is a user id or `me`
(the default). `kind` narrows to `post` or `reel`. `before` is the
`created_at` of the last post already shown. `limit` defaults to 30, at most
60. Posts the caller may not see are left out; a block in either direction
hides all of them.

#### GET /posts/feed?kind=&before=&limit=

What the Stories tab shows among the stories: the posts and reels of the caller
and of the people they know whose `stories_until` has not passed, newest first,
paged as above. People they know
have an active direct chat with them; a `close` or `custom` post that includes
the caller is there too. A `public` post of anyone else is only on that
person's profile. A server from before this answers `400`.

#### GET /posts/:id

One post. `404 post_not_found` when it does not exist or the caller may not
see it.

#### DELETE /posts/:id

Author only; `204`. Anyone else gets `404`. Its comments, reactions and
activity entries go with it.

#### PATCH /posts/:id/settings

Author only (`404` for anyone else). Any of `allow_comments`,
`allow_anonymous_replies`, `comments_private` and `allow_reactions`; returns the
post. `400 no_policy_change` with none of them. Turning something off deletes
nothing: the author still reads the comments and can delete them, and reactions
come back when they are allowed again.

#### Reactions on a post

| Method | Path | Notes |
|---|---|---|
| `PUT` | `/posts/:id/reactions` | `{reactions: string[]}`: everything the caller leaves on it, at most 2, in place of what was there; `[]` takes them back. Returns the post. `400 invalid_emoji`, `too_many_reactions`; `403 reactions_disabled` |
| `GET` | `/posts/:id/reactions` | Author only (`403 not_post_author`): `[{user_id, username, display_name, avatar_uri, emojis}]`, the last to react first |

#### Comments on a post

| Method | Path | Notes |
|---|---|---|
| `GET` | `/posts/:id/comments` | Oldest first, a flat list with `parent_id`. The caller's own threads when comments are private, and none when they are off; the author reads them all |
| `POST` | `/posts/:id/comments` | `{body, parent_id?, is_anonymous?}` → `201` with the comment. Up to 500 characters; a reply to a reply goes under the same first comment. `400 empty_comment`, `comment_too_long`; `403 comments_disabled`, `anonymous_not_allowed`; `404 comment_not_found` |
| `DELETE` | `/post-comments/:cid` | Its author, or the post's. The replies go with it. `204` |
| `PUT` | `/post-comments/:cid/reactions` | `{reactions: string[]}`, as on a post. `204` |

A comment has `id`, `post_id`, `parent_id`, `body`, `author_id`, `author_name`,
`author_username`, `author_avatar`, `is_anonymous`, `is_mine`, `created_at`,
`reactions` and `my_reactions`. An anonymous one comes with no author at all,
for the post's author too. A post the caller may not see answers
`404 post_not_found` everywhere.

---

### 7. Bots

How bots fit end-to-end encryption is decided in [ADR 0002](../decisions/0002-bots-and-e2ee.md): a bot is a participant with its own device keys, and the server never decrypts for it. Everything a bot sends is a `soc1.`/`soc1g.` envelope, exactly like a person's client; plaintext is refused with `400`.

#### Managing bots (user session)

| Method | Path | Notes |
|---|---|---|
| `POST` | `/bots` | `{username, display_name, description?}`. `username` is 4–32 of `a-z0-9_` and must end in `bot`. Returns `201 {bot, token}` — `token.token` is the secret, shown this once. Max 20 bots per owner. |
| `GET` | `/bots` | Your bots. |
| `GET` | `/bots/:idOrUsername` | A bot's public profile. `owner_id` is there for its owner alone, here and wherever a bot is shown. |
| `PATCH` | `/bots/:id` | Owner only: `display_name`, `description`, `avatar_url`, `privacy_mode`. Someone else's bot is `404`. |
| `DELETE` | `/bots/:id` | Owner only. Removes the bot's account, memberships and keys. |
| `GET` | `/bots/:id/tokens` | Live tokens (prefix and last use, never the secret). |
| `POST` | `/bots/:id/tokens` | Rotate: a new secret, every previous one revoked. `201`. |
| `DELETE` | `/bots/:id/tokens` | Revoke all; the bot stops until a new token is rotated in. |
| `POST` | `/bots/:id/dm` | Open your direct chat with the bot (`201` new, `200` existing) → `{chat_id}`. Active at once, no request. |

#### Directory and verification (#327)

| Method | Path | Notes |
|---|---|---|
| `GET` | `/bots/directory` | `q?`, `category?` (`productivity`, `moderation`, `fun`, `dev_tools`), `limit?` (30, at most 50), `offset?`. `{items: [bot + category, groups]}`: verified bots that are not suspended, those in most groups first. `owner_id` is the zero id for anyone but the owner, here and in the profile. `400 invalid_category`. |
| `GET` | `/bots/:idOrUsername/profile` | The bot, plus `category`, `groups`, `developer_name`, `website`, `privacy_url`, `requested_scopes` and its global `commands`. Works for any bot; without the badge the developer fields are empty. |
| `GET` | `/bots/:id/verification-request` | Owner: `{request}`, the latest one or `null`. |
| `POST` | `/bots/:id/verification-request` | Owner: `{category, developer_name, contact_email, privacy_url, website?, requested_scopes?, note?}`. Links are `https`. `201 {request}`; `400 invalid_verification_request` with `field`; `409 verification_pending`; `403 bot_suspended`. |
| `DELETE` | `/bots/:id/verification-request` | Owner: withdraw the open request. `204`, or `404 verification_request_not_found`. |

A request is `pending`, `approved`, `rejected` (with `reason`) or `withdrawn`. What a profile says about the developer only ever comes from an approved request; a verified bot sends another request to change it. The answer reaches the owner as a `bot_verified` or `bot_rejected` activity entry. The team's side is in [Admin panel](admin-panel.md).

A bot without the badge is not listed. The app adds one only from its link (`/b/<username>`) and warns first; the server still accepts any bot in `POST /chats/:id/bots`, so that older apps keep working.

#### Bots in a chat (user session)

| Method | Path | Notes |
|---|---|---|
| `GET` | `/chats/:id/bots` | Any member: installed bots and their scopes. |
| `POST` | `/chats/:id/bots` | Group admin only: `{bot_id | username, scopes?}`. Adds the bot as a member and posts a `bot:added:<actor>:<bot>` system message. |
| `PATCH` | `/chats/:id/bots/:botId` | Group admin only: `{scopes}`. Turning `messages.read.all` on or off posts `bot:read_all:<actor>:<bot>:on|off`. |
| `DELETE` | `/chats/:id/bots/:botId` | Group admin only. Posts `bot:removed:<actor>:<bot>`. |
| `POST` | `/chats/:id/bots/:botId/updates` | Any member: `{kind: command\|mention\|reply\|interaction, content, message_id?}`. `content` is a pairwise `soc1.` envelope encrypted to the bot. The bot must be installed with `messages.read.commands`; a full-read bot is not sent copies (`403`). |

**Privacy mode, enforced by the server.** Group sender keys addressed to a bot without `messages.read.all` are dropped on upload, so such a bot can never open ordinary group messages. Granting full read (on install or later), revoking it, or removing a full-read bot advances the group's key epoch: the bot gets keys only from the next epoch, never history, and stops being able to read after it leaves.

**Telling bots apart.** Group members carry `is_bot`, a direct chat with a bot carries `peer_is_bot`, and a bot's messages carry `sender_is_bot`, so clients badge a bot wherever its name appears. Adding, removing and granting or revoking full read leave `bot:added|removed|read_all:<actor>:<bot>[:on|off]` system messages that clients render in the reader's language.

Scopes: `messages.read.commands` (privacy mode — commands, mentions, replies and interactions only), `messages.read.all` (everything, admin-granted and announced), `messages.send`, `members.read`, `members.manage`, `events.manage`. With none given, a bot gets `messages.read.commands`, `messages.send` and `members.read`.

#### Bot API (`/api/bot/v1`, bot token)

Authenticate with `Authorization: Bot zsb_…`. Routes under `/chats/:id` answer `404 chat_not_found` when the bot is not installed there and `403 scope_missing` when the installation lacks the scope.

| Method | Path | Scope |
|---|---|---|
| `GET` | `/me` | — |
| `GET` | `/updates?offset=&limit=` | — Envelopes addressed to the bot, oldest first (max 100). Asking with `offset` confirms and deletes everything before it. Uncollected updates expire after 7 days. |
| `PUT` | `/keys`, `GET /keys/count` | — (publish and top up the bot device's keys) |
| `GET` | `/users/by-username/:username/keys` and `/identity` | Honour `username_public` and blocks (either direction). Self, a public username, or a shared chat (pending or active) may look up; a block wins. Unknown, private, blocked, and a missing bundle all answer the same `404 {error: "not_found"}`. `identity_key` is the X25519 half; with `?identity=signed` it is X25519 \|\| Ed25519, which verifies the signed pre-key. `/keys` is rate-limited (see above) and consumes one one-time pre-key only after the lookup is allowed. |
| `POST` | `/media/upload` | — |
| `GET` | `/chats/:id` | installed (or the bot's own direct chat) — `{id, type}`, `type` is `direct` or `group` |
| `GET` | `/chats/:id/members` | `members.read` |
| `POST` | `/chats/:id/messages` | `messages.send` |
| `PATCH`, `DELETE` | `/chats/:id/messages/:mid` | `messages.send` (own messages only) |
| `POST`, `DELETE` | `/chats/:id/messages/:mid/reactions` | `messages.send` |
| `GET` | `/chats/:id/messages` | `messages.read.all` |
| `POST` | `/groups/:id/sender-keys` | `messages.send` (distribute the bot's own key to send into the group) |
| `GET` | `/groups/:id/sender-keys` | installed (only keys addressed to the bot — none unless it has full read) |

Limits: 600 requests per minute per bot, 30 writes per minute per bot per chat. Over a limit: `429 {error: "rate_limited", retry_after}` and a `Retry-After` header. Bots cannot open chats with people, join calls, or be added to anonymous conversations.

SDKs that do all of this for you: [bots-sdk.md](bots-sdk.md).

#### Slash commands

A bot registers what it answers to; typing `/` in a chat lists the commands of the bots there.

| Method | Path | Notes |
|---|---|---|
| `PUT` | `/api/bot/v1/commands` | Bot token. `{commands: [...]}` replaces the bot's global set (max 100). |
| `PUT` | `/api/bot/v1/chats/:id/commands` | Bot token, installed in the chat. A chat's own set; a command there replaces the global one of the same name. |
| `GET` | `/api/bot/v1/commands`, `/api/bot/v1/chats/:id/commands` | The bot's sets. |
| `GET` | `/chats/:id/commands` | Any member: the commands of the bots in the chat that listen for commands (every bot in a direct chat with it), each with `bot {id, username, display_name, avatar_url}`. |
| `POST` | `/chats/:id/bots/:botId/autocomplete` | Any member: `{command, option, content}` where `content` is the typed value as a `soc1.` envelope for the bot. The bot gets a `command.autocomplete` event and answers within 3 s. `{choices}`, `504 autocomplete_timeout` otherwise. |
| `POST` | `/api/bot/v1/autocomplete/:request_id` | Bot token: `{choices: [{name, value}]}` (max 25). |

A command: `{name, description, description_pt?, options: [{name, description, description_pt?, type, required?, choices?, autocomplete?}]}`. `name` is 1–32 of `a-z0-9_-`; descriptions up to 100 characters; up to 10 options, required ones first; `type` is `string`, `number`, `user`, `datetime` (RFC 3339) or `choice` (1–25 `{name, value}`); `autocomplete` only on `string` and `number`. Invalid sets are refused whole (`400 invalid_command` with a `detail`).

People invoke a command as text — `/remind when:2026-11-26T09:00:00Z what:"drink water"`, with `@bot` when two bots share the name — so the group sees it. In privacy mode the bot's copy (`command.invoked`) carries `command {name, options}` already parsed. The registry and autocomplete answers are visible to the server; what a person types is not.

#### Moderation (#333)

A bot whose installation has `members.manage` can moderate. Admins grant it with "Allow it to moderate members", and granting or revoking it posts `bot:moderate:<actor>:<bot>:on|off`. Admins and moderators can never be targets: such a call is `403 cannot_moderate_admin`.

| Method | Path | Notes |
|---|---|---|
| `POST` | `/api/bot/v1/chats/:id/moderation/members/:uid/mute` | `{seconds, reason?}`, 60 s to 30 days. The member cannot send (`403 group_permission_denied`) until then. Posts `group:member_muted:<actor>:<uid>:<unix>`. |
| `DELETE` | `…/members/:uid/mute` | Lifts the mute early. Posts `group:member_unmuted`. |
| `POST` | `…/members/:uid/kick` | Removes the member and advances the key epoch. Posts `group:member_removed`. |
| `POST` | `…/members/:uid/ban` | `{reason?}`. Removes the member if they are one, and records a ban: adding them back is `409 member_banned`. Posts `group:member_banned`. |
| `DELETE` | `…/members/:uid/ban` | Lifts the ban. Posts `group:member_unbanned`. |
| `DELETE` | `…/moderation/messages/:mid` | Deletes a member's message for everyone. Never a system notice, and never an admin's or moderator's message (`404`). |
| `PATCH` | `/groups/:id` | `{title?, description?, avatar_url?, history_enabled?, history_mode?, history_limit?, permissions?}`. The name, photo and description (`avatar_url: ""` removes the photo) follow `permissions.edit_info` (`admin` by default, or `moderator` / `member`); history and `permissions` are admins only (`403 not_group_admin`). `permissions` has `text`, `stickers`, `audio`, `media`, `posting` and `edit_info`; an empty or missing `edit_info` leaves it as it is. Each real change posts a notice (`group:renamed`, `group:description_changed`, `group:photo_changed`, `group:permissions_changed`, with the actor) and sends `group.updated` to every member. |
| `GET` | `/groups/:id/bans` | Group admins: `[{user_id, name, reason, created_at}]`. |
| `DELETE` | `/groups/:id/bans/:userId` | Group admins lift a ban. |

Every action is recorded in the group's bot activity (`mod.*`). `GET /api/bot/v1/chats/:id` also returns a group's `title` and the bot's `scopes` there, so a bot can say what it has not been allowed to do.

#### Who may add a person to a group

Each person sets `group_add_policy` with `PATCH /users/me`: `everyone` (the default), `contacts` (people they share an active conversation or group with, no block either way) or `invite` (nobody adds them). Another value is `422 invalid_group_add_policy`. It is only in the answers about oneself. `POST /groups` and `POST /groups/:id/members` leave out whoever does not let the caller add them, do the rest, and name them in `not_added: [uuid]`. Joining through an invite link is not affected.

#### Group invite links (#565)

The code is 16 random URL-safe characters, never the group's name. A link works while it is not revoked, not expired, and its maker is still an admin; unknown, expired and revoked links all answer `404 invite_not_found`. Joining is as a plain member who reads from the moment they join, advances the key epoch and posts `group:joined_via_link:<uid>`. A banned user gets `409 member_banned`.

| Method | Path | Notes |
|---|---|---|
| `POST` | `/groups/:id/invites` | Admins. `{expires_in_seconds}`: `3600`, `86400`, `604800`, or `0` for never. `201 {code, group_id, created_by, created_at, expires_at, uses}`. |
| `GET` | `/groups/:id/invites` | Admins: `{invites: [...]}`, the links that still work. |
| `DELETE` | `/groups/:id/invites/:code` | Admins revoke a link. `204`. |
| `GET` | `/group-invites/:code` | Anyone signed in: `{group_id, title, avatar_url, description, member_count, is_member, expires_at}`. Never the member list. Previewing a live code records that this account may fetch the group photo (`/api/media/:id/file`); an active invite alone does not open the file to every signed-in user. The request may also carry `?invite=` or `X-Group-Invite`. |
| `POST` | `/groups/:id/sender-keys/request` | Members. `{sender_ids: [uuid]}` (max 64): asks those members to seal their sender key to the caller again, for a message the caller cannot open. Non-members, the caller and duplicates are dropped; the same pair is accepted once every 30 s. Sends `group.key_requested` `{group_id, requester_id}` to each sender and answers `{requested: n}`. Nothing is stored. |
| `POST` | `/group-invites/:code/join` | `{group_id, joined}`; `joined` is false for someone already in. |

Links are `https://<link host>/i/<code>` or `zwosocial://i/<code>`.

#### The link card of a channel post

`PUT /channel-posts/:postId/link-preview` puts a card on a post with a link. Whoever may edit the post may do it, and a new card takes the place of the old one. The author's device reads the page and makes the card; the server never fetches the address.

```json
{ "url": "https://example.com/a", "title": "Page title", "site": "Example", "description": "Optional", "image": "/api/media/<id>/file" }
```

Returns `204`. `url` must be `http(s)` and `title` is required. `image` is optional and must be an image the caller uploaded with `POST /media/upload`; it is kept as long as the post and can be read by whoever can see the channel. Anything else is `400 invalid_link_card`. An empty object `{}` says that the page has no card and clears the one there was.

The post then carries `link_preview` with the same fields. Followers get the `channel.post.card` realtime event, `{post_id, link_preview}`, where `link_preview` is `null` when there is none.

`POST /channels/:id/posts` takes `card_pending: true` when a card will follow. It is not stored: it only appears in that answer and in the `channel.post.new` event, so that apps keep a place for the card.

The file in `media_url`, when the author of the post uploaded it, is kept as long as the post. When the post is deleted it goes with it, unless something else still shows it.

#### Previewing a shared channel link (#349)

`GET /api/channels/:id/preview` returns the channel without its posts, with the description cut to 280 characters. It follows the same visibility rule as `GET /api/channels/:id`: a private channel the caller is not in is `404`, the same as one that does not exist. The app shows it on `/channel-link/:id` and follows only on the button; approval-only and invite-only channels show a note instead of a button.

A live may carry an optional cover: `POST /lives` takes `cover_media_id`, an image the host uploaded with `POST /media/upload` (it must be theirs and an image, else `400 invalid_request`). `cover_url` then appears on the live, in its preview and in the join answer, and the app shows it while the live loads. The cover is readable (`GET /media/:id/file`) by anyone signed in who holds its id while the live is running and they are not banned; the id only reaches people through a preview or join answer, which have already checked they may watch. It closes when the live ends.

`POST /api/lives/:id/heartbeat` every 15 s keeps a viewer counted. A viewer whose place expired gets it back. `404 no_live` means that the live ended or may not be watched, and `403 banned` that they were put out.

`GET /api/lives/:id/preview` answers a shared live link without joining: host, title, start time, viewer count, mode and `ended_at`. It applies the rules of `POST /lives/:id/join` and answers `404 no_live` to anyone who may not watch (banned, outside the audience) exactly as for a live that does not exist. Bot links show the public `GET /api/bots/:id` on `/bot-link/:id`; `/bots/:id` stays the owner's management screen (an owner opening their own link is sent there). Post links open `/post/:id`, which only reads and already follows the post's visibility.

#### Opening our links from outside the app (#349)

Served at the root of the link host, not under `/api`, so the reverse proxy must send these paths to the server:

| Path | What |
|---|---|
| `/.well-known/assetlinks.json` | Android App Links. Present only when `ANDROID_CERT_SHA256` (the signing key's SHA-256, comma separated) is set; `ANDROID_PACKAGE` defaults to `app.yo.messenger`. |
| `/.well-known/apple-app-site-association` | iOS Universal Links for `/a/*`, `/i/*`, `/c/*`, `/u/*`, `/b/*`, `/l/*`, `/p/*`, `/s/*`, `/z/*`. Present only when `IOS_APP_ID` (`<team id>.<bundle id>`) is set. |
| `/_zwo/og.png`, `/_zwo/icon.png` | The link preview image (1200×630) that WhatsApp and others show beside a shared link, and the icon. |
| `/a/:token`, `/i/:code`, `/c/:id`, `/b/:id`, `/l/:id`, `/p/:id`, `/s/:id` | A small page for when the app is not installed: an *Open in the app* button (`zwosocial://…`) and the store links (`PLAY_STORE_URL`, `APP_STORE_URL`, https only). It looks nothing up, so the same page answers any well-formed code and reveals nothing about what is behind it. Codes outside `[A-Za-z0-9_-]{2,64}` are `404`. Profiles (`/u/:username`) have their own page. |
| `/z`, `/z/index.json`, `/z/:id`, `/z/@:handle` | What creators made, for anybody and for search engines: see [Creators](#creators-753-754). |

The pages (`internal/platform/linkpage`) use the app's Liquid look: the dark background with its slow coloured light (still under reduced motion), a glass card, the logo, and on a profile the first letter of the name with the person's badge, never their photo. They speak Portuguese or English from `Accept-Language`, carry Open Graph tags (not on a not-found page), and have no script: their CSP allows only inline style and images from the page itself.

The app side is switched on by building with `EXPO_PUBLIC_LINK_HOST` set: the `with-link-host` config plugin adds the Android intent filter (`autoVerify`) and the iOS associated domains, for the host and its `www.` form and for every link path, anonymous invites (`/a/`) included. Both hosts must serve the two `.well-known` files. Without it the app keeps only its `zwosocial://` scheme. The release profiles in `eas.json` set it (#703); `eas-update.yml` supplies the same host only to a profile without it. `eas.json` is part of the native fingerprint, so a change to it reaches phones only with a new store build (#705). Release builds and their updates use `zwosocial.com`, so shared links read `https://zwosocial.com/u/ana` and `https://zwosocial.com/i/<code>`. The app still reads links on `www.zwosocial.com` and on the API's host, so links shared before keep working.

**The link domain.** `zwosocial.com` must send `/.well-known/assetlinks.json`, `/.well-known/apple-app-site-association`, `/_zwo/*`, `/z` and `/a/*`, `/i/*`, `/c/*`, `/u/*`, `/b/*`, `/l/*`, `/p/*`, `/s/*`, `/z/*` to the API server, unchanged and without a redirect (Android and iOS refuse a redirected `.well-known` file). The rest of the site stays where it is. On Vercel (the site's `vercel.json`) that is a rewrite per path to `https://api.zwosocial.com/<same path>`, with `zwosocial.com` set to serve the site rather than redirect to www and a `vercel.json` redirect sending every other path on it to `www.zwosocial.com`; the API then sees Vercel's address, not the visitor's, so the pages' per-IP limit is shared by everyone coming through the same Vercel edge; with Caddy on the VPS, a `zwosocial.com` site whose `handle` for those paths does `reverse_proxy 127.0.0.1:8080`. Until this is in place, a shared link opens the site rather than the page; the app itself still recognises the link. An installed app opens `zwosocial.com` links directly only from a build made with `EXPO_PUBLIC_LINK_HOST`; an older build gets the page, whose button opens the app.

#### Safety

| Method | Path | Notes |
|---|---|---|
| `GET` | `/chats/:id/bots/audit` | Group admins: the last 100 bot events in the group — `{action, actor_id, actor_name, bot_id, bot_name, detail, created_at}`. |
| `POST` | `/bots/:id/reactivate` | Owner: lift an automatic (`rate_limit`) suspension. Others are `403 suspended_by_operators`. |
| `POST` | `/bots/:id/forget-me` | Anyone sharing a chat with the bot: it gets `user.data_deletion`. `202`. |

A suspended bot gets `403 bot_suspended`; `BOTS_DISABLED=true` makes the Bot API answer `503 bots_disabled`. Bots carry `suspended` and `suspended_reason`. Details and the rules for bot developers: [Bots: abuse, limits and data](../security/bots.md).

#### Interactive messages

A bot's card, buttons, menus and forms travel inside its end-to-end encrypted message — the server cannot see or check them, so the app does. The plaintext body is:

```json
{"zi1": {"text": "Lunch?", "card": {"title": "…", "description": "…", "color": "success",
  "fields": [{"name": "When", "value": "13:00", "inline": true}], "thumbnail": "data:image/jpeg;base64,…", "footer": "…"},
  "components": [[{"type": "button", "id": "yes", "label": "Yes", "style": "primary"},
                  {"type": "button", "label": "Menu", "style": "link", "url": "https://…"}],
                 [{"type": "select", "id": "where", "options": [{"label": "Sushi", "value": "sushi"}], "max": 1}],
                 [{"type": "user_select", "id": "who", "max": 1}],
                 [{"type": "form", "id": "rsvp", "title": "RSVP", "submit_label": "Send",
                   "fields": [{"id": "name", "label": "Name", "type": "text", "required": true}]}]],
  "expires_at": "2026-12-01T00:00:00Z"}}
```

Button styles: `primary`, `secondary`, `danger`, `link` (https only, opened under the chat's link rules). Card colours are theme tokens: `primary`, `success`, `warning`, `danger`, `info`. Form fields: `text`, `number`, `date`, `choice`; each may start with a `value`, and a text field with `multiline: true` has room for a paragraph (app versions without them show the field empty, on one line). Limits: 5 rows, 5 buttons a row (a menu or form takes a row alone), 25 options, 5 form fields, 10 card fields, labels 80 characters, ids `[A-Za-z0-9_:.-]{1,64}` and unique. Anything else is dropped; text is plain, never HTML or markdown. Past `expires_at`, or with `disabled: true`, components show disabled — a bot disables them by editing its message.

A click is an `interaction` update (`POST /chats/:id/bots/:botId/updates`, also in a direct chat with the bot) whose envelope carries `{v: 1, kind: "interaction", message_id, component_id, values?}` — `values` is the picked options or user ids, or a form's `{field: value}`. The bot gets it as `interaction.created`.

| Method | Path | Notes |
|---|---|---|
| `POST` | `/api/bot/v1/chats/:id/ephemeral` | Bot token: `{user_id, content}` — a `soc1.` envelope for that member, pushed live as `bot.ephemeral` and never stored. Installed with `messages.send`, or the bot's direct chat. `202`; `404 not_chat_member`. |

#### Events: gateway and webhooks


A bot receives events two ways, like Discord: a websocket it keeps open, or a webhook the server POSTs to. Every event is recorded once with an increasing `id`; both channels carry the same JSON:

```json
{"id": 42, "type": "command.invoked", "chat_id": "…", "data": {…}, "created_at": "2026-11-25T12:00:00Z"}
```

Event types (intents): `message.created`, `message.updated`, `message.deleted`, `message.reaction` (full-read bots only), `command.invoked`, `interaction.created` (from `/updates` envelopes; mentions and replies arrive as `message.created`), `members.changed` (`members.read`), `bot.installed`, `bot.removed`, and `ping` (the owner's test event, always delivered). Payloads carry ciphertext and ids only. Events are kept 7 days and may repeat (resume, retries): dedupe on `id`.

**Gateway** — `GET /api/bot/v1/gateway` (websocket, bot token, no `Origin`). Up to 5 connections per bot.

| Direction | Frame |
|---|---|
| server → | `{"op":"hello","d":{"heartbeat_interval":30000}}` |
| → server | `{"op":"identify","d":{"intents":["command.invoked"],"resume_from":41}}` within 10 s. No intents = all. `resume_from` replays what came after it (up to 1000). |
| server → | replayed `dispatch` frames, then `{"op":"ready","d":{"bot_id":"…","resumed":1}}` |
| server → | `{"op":"dispatch","t":"command.invoked","s":42,"d":{…event…}}` |
| → server | `{"op":"heartbeat"}` every interval → `{"op":"heartbeat_ack"}` |

Close codes: `4000` unknown op, `4001` not identified, `4002` invalid intents, `4003` heartbeat missed, `4008` too many connections, `4009` too slow (resume from your last `s`).

**Webhooks** (user session, owner only):

| Method | Path | Notes |
|---|---|---|
| `GET` | `/bots/:id/webhook` | `{url, intents, has_secret}`. The secret is never read back. |
| `PUT` | `/bots/:id/webhook` | `{url, intents?}`. `https` to a public host only (private, loopback and metadata addresses are refused, also after DNS). The first time, the reply carries `secret` — shown once. |
| `DELETE` | `/bots/:id/webhook` | Stop webhook deliveries. |
| `POST` | `/bots/:id/webhook/secret` | Rotate the signing secret; the reply carries the new one. |
| `GET` | `/bots/:id/deliveries` | The last 100 attempts: `status` (`pending`, `delivered`, `dead`), `attempts`, `last_status`, `last_error`. |
| `POST` | `/bots/:id/test-event` | Send a `ping` over the gateway and the webhook. `202`. |

Each delivery is a `POST` with `X-ZwoSocial-Event`, `X-ZwoSocial-Delivery`, `X-ZwoSocial-Timestamp` (unix seconds) and `X-ZwoSocial-Signature: sha256=<hex HMAC-SHA256(secret, timestamp + "." + body)>`. A receiver must check the signature and reject a timestamp more than 5 minutes from its clock — that is the replay protection (`bots.VerifySignature` in Go does both). Any `2xx` within 10 s is success; redirects are not followed. Failures retry after 10 s, 30 s, 2 min, 10 min and 1 h; after 6 attempts the delivery is dead.

### 8. Hangout rooms

A room is a place in a chat that stays open while anyone is in it. People drop in and out without ringing anyone, and everyone in it publishes audio and video. It belongs to a direct chat or a group, so "may you be in it" is "are you in the chat" (plus the chat's *who can call* setting and, in a direct chat, no block either way). The streams are end-to-end encrypted with a key the devices derive from that chat, as calls are.

| Method | Path | Notes |
|---|---|---|
| `POST` | `/rooms` | `{chat_id}`. Drops you into the chat's room, opening it if none is open; one open room per chat. Returns a grant (below). |
| `GET` | `/rooms` | The open rooms you may drop into, with `members` (who is in each, earliest first). Rooms you were removed from and blocked direct chats are left out. |
| `POST` | `/rooms/:id/join` | Drop into a room by id. Already being in it is a success that changes nothing. |
| `POST` | `/rooms/:id/leave` | `204`. The room ends when the last person leaves. |
| `POST` | `/rooms/:id/heartbeat` | Every 15 s while the room is on screen. `409 not_in_room` once the server took you out: leave the SFU. |
| `POST` | `/rooms/:id/lock` · `/unlock` | Anyone in the room. A locked room keeps everyone in it and turns away new people. Returns the room. |
| `DELETE` | `/rooms/:id/members/:uid` | Remove someone: the person who opened the room, or a group admin or moderator, while in it. The owner can only be removed by an admin. The person is taken off the SFU and may not come back to this room. |

Grant: `{room, url, sfu_room, token, identity, expires_at}`. `sfu_room` is `hangout-<room id>`, never the same as a call's room; the token is valid for 5 minutes, publishes and subscribes, and never administers. A room holds 8 people.

A person is in one room at a time: dropping into another takes them out of the first. Someone silent for 45 s (no heartbeat) is taken out, a room with nobody left ends, and no room stays open longer than 12 hours.

Errors: `404 no_room` (no such room, or not yours to enter: the same answer, so it confirms nothing), `409 room_locked`, `409 room_full`, `403 kicked`, `403 forbidden`, `409 not_in_room`, `503 rooms_disabled` (no SFU configured).

Websocket events go to the chat's members: `room.opened`, `room.joined`, `room.left` (with `user_id`, and `kicked: true` for a removal), `room.updated` (lock) and `room.ended` (`room_id`). Each carries `chat_id`, and every one but `room.ended` carries the `room` as it is now, so a client replaces what it has. Opening a room sends no push.

### 9. Anonymous conversations (#211, #513)

Direct and group conversations where each participant chooses, on joining, to appear by name or as `Anónimo#N`. They are **not end-to-end encrypted** (`e2ee: false` on every conversation): group E2EE binds a sender's key to their identity, so a modified client could unmask an alias. The server stores who is who and never serialises it for an alias, not even to admins. Moderation reports keep the real sender.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/anon/conversations` | The caller's conversations and invitations. A DM blocked by the caller is left out. |
| `POST` | `/anon/groups` | `{title, ttl_seconds?, anonymous}`. The creator is admin and receives `invite_token`. |
| `POST` | `/anon/dms` | `{user_id, ttl_seconds?, anonymous}`. Anyone can start one; starting again returns the same one. 10 per hour. The recipient appears by name: the starter chose them. |
| `POST` | `/anon/join` | `{token, anonymous}`, the group invite link. `403 banned`. |
| `GET` | `/anon/conversations/:id` | One conversation. An invitation shows no participants. |
| `PATCH` | `/anon/conversations/:id` | `{title?, ttl_seconds?}`. Groups: admins. DMs: either side, expiry only. Applies to new messages. |
| `POST` | `…/:id/invite-link` | Admins: a new link; the old one stops working. |
| `POST` | `…/:id/invite` | Admins: `{user_ids}`. Each invitee picks name or alias on `accept`. |
| `POST` | `…/:id/accept` · `…/:id/decline` | `{anonymous}` on accept. |
| `POST` | `…/:id/leave` | Coming back later is a new seat, never the old alias. |
| `POST` | `…/:id/reveal` | One-way: the caller becomes known. In a DM, once both have revealed, returns `{chat_id}` of the normal chat. |
| `POST` | `…/:id/block` | DMs only. Silent: the other side keeps sending without error, nothing arrives. |
| `POST` | `…/:id/report` | `{reason, participant_id?, message_ids?}`. Keeps a copy of the messages with their real sender. |
| `POST` | `…/:id/participants/:pid/remove` | Admins: `{ban?}`. Not other admins. |
| `GET` | `…/:id/messages?after=` | Oldest first, 200 a page. |
| `POST` | `…/:id/messages` | `{body?, media_id?}`. Media is an image, video or audio the caller uploaded. 30 a minute (`429`). |
| `POST` | `…/:id/read` | `{message_id}`. |
| `GET` | `/anon/messages/:mid/media` | The attachment's bytes, with no owner and no file name. |

A message expires `ttl_seconds` (5 min to 24 h, default 24 h) after it is sent, by the server's clock. Reads hide it at once and a sweep deletes it every minute; its file has the same deadline. Participants carry `id`, `alias_no` and `anonymous`; `user_id`, `username`, `display_name` and `avatar_uri` appear only for someone known. Messages carry `participant_id`, never a user id.

Websocket: `anon.message` (the message), `anon.roster` (reload participants), `anon.invited`, `anon.removed`, `anon.graduated` (`{conversation_id, chat_id}`). Push says "New anonymous message" with no name and no text.

### 10. Activity (#547)

Everything that is pushed and is not a chat message: replies and mentions, news from the channels they follow, lives, game tables, missed calls and what happens to the account. Replies, mentions, channels and collaborative stories are pushed with `data.type = "activity"` and the ids below, so a tap opens where it happened. The kinds in the table keep the push type they always had, which released apps route by, and carry the entry's `activity_id`, so opening the push reads the entry. An entry is recorded even with its push category switched off; a conversation the caller muted leaves none. Ordinary chat messages stay push-only. Mentions in groups are found by the device in the decrypted text and kept on it: the server cannot read them.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/activity?cursor=&limit=&kinds=&unread=` | Newest first, 30 a page (max 50). `cursor` is `0` for the first page and then the `next` of the page before. Returns `{items, unread, next}`. Released apps page with `before=<last id>` instead, and never get `story_recap`. `kinds=a,b` (64 at most) and `unread=1` narrow the list, page by page; `unread` in the answer still counts everything. |
| `GET` | `/activity/unread` | `{unread}`. |
| `POST` | `/activity/read` | `{ids?: number[], all?: bool, kind?, chat_id?, story_id?, post_id?}`. `kind` reads every entry of that kind, in one chat with `chat_id`, about one story with `story_id` or about one post with `post_id`: the app sends `call_missed` when the missed calls are seen in the call list or in their chat, and `story_reaction`, `story_comment`, `post_reaction` or `post_comment` when who reacted or the comments are opened. Only the caller's own entries. `204`. |
| `GET` | `/activity/rules` | `{rules: {<kind>: "quiet" \| "off"}}`: what the person chose to get less of. `quiet` stays in the list without a push, `off` is not recorded at all. A kind that is not there arrives in full. |
| `PUT` | `/activity/rules` | `{kinds: string[], level: "all" \| "quiet" \| "off"}`, 64 kinds at most → the same as `GET`. It counts from then on. `new_login`, `credential_changed`, `app_expired` and `chat_no_contact` cannot be turned down: `400 invalid_rule`, and nothing changes. The switches in `/notifications/prefs` still apply to the push. |
| `PUT` | `/channels/:id/notifications` | `{enabled}`. Whether the channel's posts and lives reach the caller. On when following; `409 not_following` otherwise. Returns the channel, whose `notifications` field is set for followers. |

An item has `id`, `kind` (`story_mention`, `story_reshared`, `story_reaction`, `story_comment`, `story_recap`, `story_comment_reply`, `story_comment_mention`, `post_reaction`, `post_comment`, `post_comment_reply`, `post_comment_mention`, `channel_comment_reply`, `channel_comment_mention`, `channel_post`, `channel_live`, and for collaborative stories `story_collab_invite`, `story_collab_accepted`, `story_collab_declined`, `story_collab_contribution`, `story_collab_left`, `story_collab_removed`, `story_collab_ended`), `created_at`, `read`, `actor` (`{id, name, username, avatar_url}`, or `null` when anonymous or when the channel itself posted), `preview` (up to 140 characters; a collab's name for the collab kinds) and whichever of `story_id`, `story_comment_id`, `channel_id`, `channel_title`, `channel_avatar`, `post_id` (a channel's post, or one on a profile for the `post_` kinds), `post_comment_id`, `channel_comment_id`, `live_id`, `collab_id`, `chat_id`, `chat_title` (a group's name, only while the caller is in it), `conversation_id`, `table_id`, `detail` apply. Nobody gets an entry for their own doing, and someone replied to is not told again about a mention in the same comment.

| `kind` | Push `type` | Carries |
|---|---|---|
| `live_started`, `live_invite`, `live_cohost_invite` | `live.started`, `live.invite`, `live.cohost_invite` | `live_id`, `chat_id` in a group; `preview` is the live's title |
| `game_invite`, `game_request`, `game_accepted`, `game_wanted`, `game_wanted_anyone` | `play.invite`, `play.request`, `play.accepted`, `play.wanted`, `play.wanted_anyone` | `table_id` when there is one; `detail` is the game. `game_wanted_anyone` has no `actor`: a stranger is never named |
| `call_missed` | `call.missed` | `chat_id`; `detail` is `voice` or `video` |
| `chat_accepted` | `chat.accepted` | `chat_id`. Not pushed to someone online |
| `chat_no_contact` | `chat.no_contact` | `chat_id`, no `actor` |
| `anon_invite` | `anon.invite` | `conversation_id`; `preview` is the group's name. No `actor`: it never says who invited |
| `story_collab_expiring` | `story.collab_expiring` | `collab_id` |
| `event_reminder`, `event_starting` | `event.reminder`, `event.starting` | `chat_id`; `detail` is the message that holds the event (`event_id` in the push). No `actor` |
| `app_event`, `app_expired` | `activity` | No `actor`. `detail` is JSON, `{app, name, event?, where?, url?}`, and `preview` what happened. See [Connected apps](#13-connected-apps-337) |
| `new_login` | `new_login` | `preview` is the device |
| `credential_changed` | `credential_changed` | `detail`: `pin_set`, `pin_changed`, `pin_removed`, `pin_reset`, `email_verified`, `email_removed`, `phone_changed`, `session_revoked`, `sessions_revoked`, `new_login_rejected` |

**One entry for many people.** `story_reaction` and `story_comment` are one entry per story, and `post_reaction` and `post_comment` one per post, however many people react or comment, so the app says "Ana and 30 others reacted to your story". Besides the fields above they carry:

- `people`: how many people are in it (`1` for any other kind). Someone who reacts twice, or comments five times, is one. An anonymous commenter is counted and never named: they are not in `actors`, and `actor` is `null` when they were the last.
- `actors`: up to three of them, the latest first. `actor` is the latest.
- `emojis`: `[{emoji, count}]`, the most used first, for `story_reaction` and `post_reaction`. `detail` holds what `actor` left.
- `preview`: the latest comment, for `story_comment` and `post_comment`.
- `seq`: where the entry stands in the list, which news moves to the top. News after the entry was read makes it unread again. A changed emoji is not news, nor is taking a reaction back or deleting a comment: those only correct the entry, and it goes away with the last person in it.

Their pushes (`data.type = "activity"`) are grouped too. The first one goes at once; after it the story or post stays quiet for 3 minutes, then 10, 30 and 60, and one push at the end tells all that came meanwhile, unless the entry was read by then. Each replaces the one before it on the phone (`collapse_key` and `tag` on Android, `apns-collapse-id` on iPhone), so there is one notification per story or post and kind, not one per person.

`story_recap` is how the caller's stories did, once all of them ended (or once a day for someone who always has one up). It arrives read and is never pushed. `detail` is JSON, `{stories, views, reactions, comments, emojis}`, and `actor` is whoever reacted the most. Stories with fewer than 3 views and nothing else leave none.

Collaborative stories (#654): an invite goes to each person invited, an accept to the owner, a decline or a leave to the owner, a new part to the owner and everyone who accepted (never its author), a removal to the person removed, the end to everyone who accepted. Declines, leaves and ends are not pushed. Pushes of new parts of one collab are grouped: at most one per person every 3 minutes, saying "N people added" when more than one did. Someone who accepted and has added nothing gets one push (`type: story.collab_expiring`, `collab_id`, `collab_title`) 2 hours before the story ends. Pushes are written in the language the app sent with its push token (`locale` on `PUT /notifications/devices`), English when none.

Websocket: `activity.new` with `{item}`, to the recipient; a shared entry comes again with the same `id` when someone joins it. `activity.changed` with `{item}` corrects an entry without news in it, and `people: 0` means it is gone. `story.collab` with `{collab_id, event}` (`invited`, `accepted`, `removed`, `contribution`, `ended`) to everyone in the collab, invites included, and to someone just removed.

#### Pausing notifications (#718)

`PATCH /notifications/prefs` with `pause_seconds` (1 to 2592000, 30 days) holds back every push from now until then, and `0` ends the pause: `400 invalid_pause` for anything else. `GET` and `PATCH` return `paused_until`, or `null` when nothing is paused. The switches keep their values. What was held back is not sent later: messages wait in their chats and the rest in the Activity tab. Security notices (`new_login`, `credential_changed`) are sent all the same. The pause is the account's, so it holds on all its devices.

### 11. Live modes and seats (#575)

`POST /lives` takes optional `mode`, `seats` and `seat_policy`; every live carries them back.

- `mode`: `solo` (default; the host with up to 3 guests sharing the screen), `guests` (the host on screen and a column of up to 8 seats) `voice` (#576: audio only, up to 11 round seats) or `screen` (#577: the host shares their screen with the camera on top, up to 3 guest seats; Android only in the app).
- `seats`: people on stage besides the hosts, `1` to the mode's most; defaults to the most (8 for `voice`).

In a `voice` live every publishing token and stage permission is limited to the microphone (`canPublishSources: ["microphone"]`), so the SFU itself refuses a camera or a shared screen.
- `seat_policy`: `request` (default — `POST /lives/:id/stage/request` asks and a moderator accepts with `POST /lives/:id/stage/:uid`), `free` (the request takes a free seat at once) or `invite` (`403 forbidden`; only moderators call people up). Moderators change it mid-live with `PATCH /lives/:id/settings {"seat_policy"}`, announced as `live.settings`.

Someone going on stage gets the lowest free seat and keeps it until they leave, so the layout does not shuffle; members carry `seat` and `hearts`, and `live.stage` events carry `seat`. A full house is `409 seats_full` and leaves a request as it was. `POST /lives/:id/hearts {"n", "to"?}` with `to` set to a guest on a seat counts the hearts for the live and for that guest, and the room gets `live.seat_hearts {user_id, hearts}`.

#### When the hosts are gone

A live ends when a host ends it, or two minutes after the last host left its room. The phone is not asked: one that crashed or was closed cannot answer. Every 15 seconds the server asks the SFU who is in the room (`RoomService/ListParticipants`), so it works with every version of the app. Coming back within the two minutes keeps the live; an SFU that does not answer is not counted as an absence. Everyone who saw the live start gets `live.ended`, the host included. The sweep after six hours stays for a server without an SFU.

#### Who is watching

Lives and join answers carry `host_avatar`, people on stage and comments carry `avatar_url`, and a join answer carries `watchers`: up to 3 `{user_id, name, avatar_url}`, the faces at the top of the screen. When someone comes in the room gets `live.joined {viewer, first}` (`first` is false for someone coming back) and `live.left {user_id}` when they go. A group's live tells everyone in it. In any other live the audience are strangers to each other, so only its hosts and moderators get names; the rest see the count. A photo follows its owner's privacy setting.

#### Telling people about a live

A push under the category `lives`, a switch in `GET`/`PATCH /notifications/prefs` (`lives`), on by default. The data is `{type, live_id, host_name}` and tapping it opens the live.

| `type` | Sent to |
|---|---|
| `live.started` | The group, or the host's contacts for a live in Stories. Not repeated when the same host starts again in the same place within 10 minutes |
| `live.cohost_invite` | The person asked to host it together |
| `live.invite` | People a host invites, once per live, and only contacts of theirs or members of the live's group |

Whoever muted the conversation, or is blocked in either direction, is left out. A channel's lives reach its followers through their activity (`PUT /channels/:id/notifications`), under the same switch.

### 12. Game tables

Up to 6 people at a table with voice and video, playing `uno` (Maka, 2 to 4; the id is older than the name and released apps depend on it), `burro` (2 to 6), `sueca` (4), `ludo` (2 to 4), `irrites` (Não te irrites, 2 to 4), `life` (Kota, 2 to 6), `chess`, `checkers` or `connect4` (two play, the others watch). [How each one is played](../features/games.md). Everything is under `/play` and needs a session. The server holds the whole game and decides every move: each person is sent only what they may see (`match.view`), so another player's cards never reach a phone.

| Method | Route | What it does |
|---|---|---|
| GET | `/play/games` | `{games}`: the ids this server offers. An app shows only those it knows. `burro`, `sueca`, `ludo`, `irrites` and `life` are left out while `PLAY_NEW_GAMES` is off, because apps released before them cannot draw them |
| GET | `/play/home` | Games with how many play and wait, open tables, settings, and `current` when there is a seat to go back to |
| PATCH | `/play/settings` | `notify_friends`, `notify_anyone`, `strangers_ok`, `ranking` (who sees me in rankings: `friends`, `everyone` or `nobody`) |
| GET | `/play/ranking/:game?scope=friends\|everyone` | `{game, scope, people, me?, total, shown}`, best first, up to 100. See Ranking below |
| PUT, DELETE | `/play/favorites/:game` | Be told when someone wants this game |
| POST | `/play/match` `{game}` | Look for a stranger: `{table_id?, waiting}`. Sent again every few seconds; a search 20 s old is dropped. A game in a page (`web:<id>`, with an optional `build`) answers with a table at once: see Strangers |
| DELETE | `/play/match` | Stop looking |
| POST | `/play/tables` `{game, access, chat_id?}` | Open a table. One opened in a chat is the chat's: see below |
| GET, PATCH | `/play/tables/:id` | The table; the host changes `game`, `access`, `options` or `seats` between games. `options` belongs to the game: `{"hand": 3 to 8}` for `burro`, the cards each is dealt, `{"short", "points"}` for `sueca`, and `{"short", "blocks"}` for `ludo`. `seats` is the ids of everyone at the table, in the order they sit |
| GET | `/play/tables/:id/card` | The outside of a table (a story, a link). `can` is `in`, `join`, `ask`, `pending`, `declined`, `full`, `friends_only` or `closed` |
| POST | `/play/tables/:id/join` | `{table}` when seated, `{requested: true}` when the host has to answer |
| POST | `/play/tables/:id/requests/:uid` `{accept}` | The host's answer |
| POST | `/play/tables/:id/invite` `{user_ids}` | Up to 30 friends. Invitations are to people: a `chat_id` answers `400 invalid_request` |
| GET | `/play/tables/:id/wire` | Of a game that runs in a page: where its moves go, LiveKit `{url, token, room, seat}`, or `{place, seat}` in a call or a live |
| PUT | `/play/tables/:id/seat` `{play, to?}` | Of the same: play, only watch, or give the seat to somebody |
| PUT | `/play/tables/:id/players` `{players}` | Who plays from now on, of the people at the table: as many as the game takes. Empty, whoever comes first. Whoever runs the table, and not in the middle of a match |
| POST | `/play/tables/:id/start`, `/move`, `/react`, `/leave` | Leaving a running game loses it, except in Sueca, where the table plays the hand out for whoever left |
| POST | `/play/tables/:id/heartbeat` | Every 15 s, answers `{version}`; 45 s of silence loses the seat |
| GET | `/play/tables/:id/media` | LiveKit `{url, token, publish}` |
| PUT | `/play/tables/:id/people/:uid/media` `{on}` | Let someone be seen and heard, or stop it |
| DELETE | `/play/tables/:id/people/:uid` | The host removes someone, who cannot come back |
| POST | `/play/tables/:id/report` `{user_id, reason, note?}` | `nudity`, `abuse`, `minor`, `cheating`, `spam` or `other` |
| GET, POST | `/play/places/:kind/:id` `{game, players?}` | The game in a call (`kind` `call`, `id` the chat) or a live (`live`): `{kind, id, can_run, can_sit, table}`. POST opens one, or answers with the one already open. With `players` only those have a seat, whoever asks among them, and the others watch |
| DELETE | `/play/tables/:id` | Close the game of a call or a live for everyone |
| GET, POST | `/play/chats/:id` `{game, players?}` | The tables open in a chat, `{tables}`. POST sits down at the chat's table for that game, or opens one, and answers the table with `opened`: true when it was opened now, which is when the app sends the chat a `game` message |
| GET | `/play/chats/:id/voice` | `{url, token, publish}` for the voice of a game played in the messages of a chat (bowling, Two truths), for whoever is in it. Sound only, encrypted to the server and not end to end. `404` with a block in a direct chat, `503 media_disabled` without LiveKit |
| POST | `/play/founders/helio` `{white, moves}` | A game of chess against Hélio. `moves` is the whole game, as `e2e4`. Answers `{moves, match, thought_ms}`, with his move in it when it was his turn. Nothing is stored and nothing counts for the ranking. `400` when the game cannot be, `503 founder_away` without Stockfish. `founders` in `/play/home` says whether he is there |

`access` is `friends` (the host's contacts and whoever is invited), `ask` (anyone may ask) or `open` (anyone may sit down). A story carries a table as a `play` sticker: `{"type": "play", "table_id", "game"}`.

**Ranking.** Each game has its own points, from 1000, moved only when a game ends at the server and in the same transaction. They are Elo with at most 32 at stake: the winner is set against every other player, and at Sueca each of the pair that won against each of the other, so beating the same weaker person again is worth less each time. Whoever leaves halfway loses, also in Maka when the others go on. A game that ends before everyone had a turn does not count. `people` and `me` carry `place`, `points`, `played`, `won`, `drawn`, `streak` and `best_streak`; `me` is absent until the first game that counted. Friends are people with an accepted direct chat, and see each other unless one chose `nobody`; only who chose `everyone` is in everyone's list. A block hides both ways. Bowling is not ranked: it is played in encrypted messages and the server never learns the score. A story carries someone's place as a `rank` sticker, with the numbers as they were when shared: `{"type": "rank", "game", "look": "place"\|"points"\|"streak", "scope", "place", "points", "played", "won", "streak"}`.

**In a call or a live.** The table belongs to the place: one at a time, with no media room of its own, since people already see and hear each other there. Nobody is invited to it. In a call everyone present may choose, start and close the game, and sits down as it opens, up to six; the rest watch. In a live only the host and co-hosts may (`can_run`), whoever is on stage plays (`can_sit`), and the viewers get the table as seen from outside: no hands, no legal moves, and only the photos that are public. Hanging up or leaving the stage gives up the seat at the next heartbeat. Everyone in the place receives `play.place {kind, place_id, table_id, table}`; a null `table` means the game closed. At these tables inviting and removing people answer `403 forbidden`, changing `access` answers `400 invalid_request`, and `media` answers `503 media_disabled`.

**In a chat.** A game sent from the attachments is a `game` message, encrypted like any other: `{"kind": "game", "game", "name", "tagline", "color", "icon"}`. It is an invitation and not a table, so it works again next week.

A table opened in a chat with `access` `friends` belongs to that chat. Its members sit down without asking; anyone else has to be invited, the host's friends included, who get `friends_only` and do not see it on their home. The members who are online get `play.home` when it opens and closes, with no `play.invite` and no push: the notice is the message. When the host changes `access` to `ask` or `open` it becomes a table like any other. Tables and cards carry `from_chat`, for everyone, and `chat_id`, only for that chat's members.

**Games that run in a page (#770).** Their `game` is `web:<id>` and their tables carry `web` `{id, build, name, seats}`: up to 8 play and 16 are at the table, it never leaves the `lobby`, and nothing of what happens in the game comes here. With `?web=1` on `home`, `chats/:id`, `places/:kind/:id`, `tables/:id` and `card` an app says that it can draw them; without it they are left out, or `404`. `join` takes `{watch}`. People outside the table get `play.web.invite`, `play.web.answer` and `play.web.place` in the place of the names below. `409 old_build` is a table that began with a version that is gone. `build` on `POST` is a version under test: `web` then has `channel` and `by`, `can` is `testing` for whoever is not in the test, and they get `403 test_only`. [How the moves go](creators.md#6-rooms).

**Strangers.** `POST /play/match` answers `403 consent_required` until `strangers_ok` is on, which the app only sends after the person says they are 18 and accepts the rules. Two strangers start with camera and microphone off, and neither is published until both agree. The same two are not put together again for 30 minutes, and never when one blocked the other. Table media is not end-to-end encrypted, and the app says so.

For a game that runs in a page there is no queue. The first person is alone at a table with `origin: "match"`, with the game open, and the next ones come to it while there is a seat, in the same version of the game. Nobody else gets in, not with the address of the table, and nobody invites. There is no voice. Whoever gets up is not put together with the same people again for 2 minutes. A game for one person, or under test, answers `400 invalid_request`.

**Moves.** `{"type": "play", "card", "color"?, "more"?}`, `draw`, `pass`, `uno` (saying Maka) and `catch` for Maka, where `more` is the ids of cards equal to `card` that go down with it, in order: the first has to follow, the last says the colour, and what they do adds up (`sets` in the view says that the server takes it, and `event.cards` which went down); `{"type": "move", "from", "to", "promo"?}` for chess, `{"type": "move", "path"}` for checkers and `{"type": "drop", "col"}` for 4 in a row. These four may also say the turn they are for: `ply` is `plies` in the view of the games for two and `event.seq` in Maka's. With it, a move sent again counts once and gets the same answer, and one for a turn that has passed gets `stale_move`; without it, as older apps send them, nothing changes. Burro takes `{"type": "play", "card", "ply"}`, `{"type": "draw", "ply"}` and `{"type": "give", "to": "left" or "right", "ply"}`, where `ply` is the turn the move is for, as in the view: sent again it counts once. Sueca takes `{"type": "play", "card", "ply"}`, `{"type": "next", "ply"}` to move on to the next hand, and `{"type": "back"}` to take back the cards the table is playing for someone. Ludo takes `{"type": "roll", "ply"}` and `{"type": "move", "piece", "ply"}`. `irrites` takes `{"type": "roll", "ply"}` and `{"type": "move", "piece", "n", "ply"}`, one of `match.view.moves`. `life` takes `{"type": "spin"}`, whose number the server draws, `{"type": "choose", "option"}` with one of `match.view.options`, and `{"type": "repay"}`, 50 back to the bank before spinning; a turn there lasts 30 s, and then the server plays the safest. Games for two also take `resign`, and chess and checkers `draw_offer`, `draw_accept` and `draw_decline`. A turn lasts 25 s in Maka (then the server draws and passes) and in Burro (then it plays the lowest card), 20 s in Ludo and `irrites` (then it throws, and moves the best piece) and 30 s in Sueca (then it plays the card that gives the least away) and in 4 in a row; chess gives each side 10 minutes and checkers 8.

**Matches in pairs.** `match.winner` is one of the people who won and `match.winners` is all of them. A Sueca match that is missing someone waits: the table goes back to `lobby` with `match` present and not `over`, `start` answers `409 not_enough_players`, and the match goes on by itself once there are four people. `POST /play/match` answers `400 invalid_request` for a game that needs more than two.

**Events.** `play.table {table}` after every change (a lower `version` than the one on screen is old news), `play.reaction`, `play.invite`, `play.answer`, `play.closed`, `play.matched`, `play.home` and `play.wanted`. Push types are `play.invite`, `play.request`, `play.accepted`, `play.wanted` and `play.wanted_anyone`; the last never names the stranger. Favourites tell a person at most once an hour, and one table tells at most 30.

Errors: `404 no_table`, `not_at_table`; `400 invalid_request`, `unknown_game`; `403 forbidden`, `friends_only`, `declined`, `consent_required`; `409 table_full`, `not_enough_players`, `game_running`, `no_game_running`, `not_your_turn`, `game_over`, `stale_move` (for a turn that has passed); `422 illegal_move`; `503 media_disabled`.

### 13. Connected apps (#337)

A person links an account at another service, is told of what happens there, and may let **verified** bots act with it. Linking goes through the connector provider (Composio, with its own OAuth apps): the server keeps only the provider's id for the account, its name there and what the person is told of, never a token.

The services are Google Calendar, Gmail, Outlook, Calendly, Trello, Linear, Notion, Google Drive, GitHub, Slack, Instagram and Facebook, in the catalog of `server/internal/modules/integrations/toolkits.go`. Adding one that Composio has an OAuth app for is one more entry there, plus its logo and words in the app (`mobile/data/connected-apps.ts`).

**Setting it up.** `COMPOSIO_API_KEY` is enough to link accounts: at start the server finds the auth config of each service at Composio and makes the ones that are missing. `COMPOSIO_AUTH_CONFIG_<TOOLKIT>` picks another. To be told of events, set `INTEGRATIONS_WEBHOOK_URL` to this server's public `https://…/api/integrations/webhook`: the server registers it at Composio when the project has no webhook yet, and finds its secret there. A project has one webhook, so one that points somewhere else is left alone; give its secret in `COMPOSIO_WEBHOOK_SECRET` when it does reach this server. A service with nothing to offer (no events without the webhook, and no actions for bots) is listed with `available: false`.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/integrations` | `{toolkits: [{slug, name, group, available, events, connection?}]}`. `group` is `calendar`, `mail`, `tasks`, `files`, `code`, `chat` or `social`. `connection` is `{status, account, connected_at, last_used_at, bots: [{id, username, display_name}]}`, where `status` is `active`, or `expired` when it has to be linked again. `events` is `[{key, on, target?, targets?}]`: `target` is `repo` or `board` for an event about one of them, and `targets` (`[{id, name}]`) the ones chosen. Instagram and Facebook also have `social`, below. |
| `POST` | `/integrations/:toolkit/link` | `{callback_url?}` → `{url}`, the provider's consent screen. The callback must be one of the app's schemes (`zwosocial://`, `exp+yo://`), otherwise the configured one is used. `409 already_connected`. |
| `POST` | `/integrations/:toolkit/confirm` | After the redirect: the server asks the provider whether the account is active. `409 connection_pending`, `400 connection_failed`. Returns the toolkit. |
| `DELETE` | `/integrations/:toolkit` | Revokes at the provider and forgets the account and its grants. `204`. |
| `PUT` | `/integrations/:toolkit/bots/:bot` | `{allowed}`; `:bot` is an id or username. Only verified bots: `403 bot_not_verified`. |
| `GET` | `/integrations/:toolkit/targets` | `{targets: [{id, name}]}`: the repositories or boards of the account that events can be about, 200 at most. |
| `PUT` | `/integrations/:toolkit/events/:event` | `{on, target?: {id, name}}`, `target` for the events that have one, one call each. `400 target_needed`, `409 too_many_targets` (20 for one event), `422 action_failed` when the service refuses, for example a repository the person does not administer. Returns the toolkit. |
| `POST` | `/integrations/webhook` | For Composio, not for the app. `401 bad_signature`. |

#### Instagram and Facebook

Stories, posts, reels and what a channel publishes can also go to the person's Instagram and Facebook, and the messages people write there can be read and answered here. Instagram takes this only from Business and Creator accounts, and Facebook only from Pages, so whoever has more than one Page picks which.

Publishing needs `INTEGRATIONS_WEBHOOK_URL`, because Instagram and Facebook fetch the files from this server, and `ffmpeg`. Without them `can_share` is `false`.

| Method | Path | Notes |
|---|---|---|
| `PUT` | `/integrations/:toolkit/settings` | `{page?: {id, name}, auto_stories?, auto_posts?, auto_channels?, inbox?, in_chats?}`, only what changes. The pages are in `/integrations/facebook/targets`. Returns the toolkit, whose `social` is `{needs_page, page?, auto_stories, auto_posts, auto_channels, inbox, in_chats, inbox_refused, can_share}`. The `auto_*` start off; they are what the app has switched on before the person publishes, and the server never publishes by itself. `inbox` starts on, and so does `in_chats`: whether its conversations stand among the chats. `400 page_needed`. |
| `POST` | `/integrations/shares` | `{id, apps, kind, caption?, media_ids?, overlay_id?}` → `202 {shares}`, one for each app. `kind` is `story`, `post` or `reel`. `id` is made by the app: asking twice with it publishes once. `media_ids` are up to 10 of the person's own uploads, and `overlay_id` a see-through PNG with a story's words and stickers, put over the photo or video here. `400 invalid_share`, `429 too_many_shares` (30 on their way). |
| `GET` | `/integrations/shares` | `{shares: [{id, app, kind, status, reason?, created_at}]}`: `status` is `queued`, `done` or `failed`. |
| `GET` | `/integrations/shared/:token/:file` | Public: where Instagram and Facebook fetch a file. The token is made for one share and ends with it. |
| `GET` | `/integrations/inbox` | `{threads: [{id, app, name, last_at, mine, sealed?, kind?, unread, reply_until?, pinned_at?, muted, archived}], unread, apps: [{app, account, refused, in_chats}]}`. `reply_until` is when the 24 hours to answer end: each message from the other person starts them again, and it is absent once they are over. `sealed` is the first words of the last message, closed for the phones of the person (see below), and `kind` what came with it, like `attachment`. |
| `POST` | `/integrations/inbox/look` | Looks for new messages now, and returns the same. |
| `GET` | `/integrations/inbox/:thread?older=` | `{thread, messages: [{id, mine, text, at, attachment?, url?, preview?, width?, height?, reply_to?, reactions?}], open, next?, max_bytes, can}`, oldest first, asked of the service each time. `older` asks for the page before, with the `next` of this one. `can` is what else can be done there:  It marks the conversation as read here, not there. |
| `PUT` | `/integrations/inbox/:thread` | `{pinned?, muted?, archived?}`, only what changes. Returns the thread. A muted one still counts as unread, without a push. |
| `POST` | `/integrations/inbox/:thread/messages` | `{text, media_id?, reply_to?}`, where `media_id` is a photo uploaded only for this and `reply_to` a message of an Instagram conversation → `201 {message, thread}`. `409 window_closed` after the 24 hours, `400 invalid_text`, `422 action_failed`, `502 reply_unknown` when the service did not say whether it was sent: look before sending again. |
| `POST` | `/integrations/inbox/:thread/reactions` | `{message_id, emoji}`, only on Instagram; an empty `emoji` takes it back. `204`. |

- **What does not go.** `reason` says why a share failed: `needs_photo` (Instagram has no posts of only words), `video_story` (Facebook does not take one through Composio), `mixed` (a Facebook post with photos and videos together), `long_video`, `needs_page`, `format`, `gone`, `refused`, `expired` (6 hours without getting there), `disconnected`, and `unknown`, when the service did not say whether it was published. A video longer than 60 seconds becomes several Instagram stories. The end of a share is an `app_event` entry in Activity.
- **The 24 hours.** Both let an account answer only within 24 hours of the other person's last message, and a conversation cannot be started from here. The server checks before it asks, and believes the service when it refuses.
- **New messages.** Neither tells Composio of one, so the server looks: every `INTEGRATIONS_INBOX_EVERY` (5 minutes unless set), five times as often while someone is writing and a third when it is quiet. Each look is a call to Composio. News comes as a push (`inbox.message`) with the app, the person and `sealed`, never the text in the clear, as `inbox.message` with the `thread` on the websocket, and as `inbox.changed` when something else about the list did.
- **What is kept.** With whom, when, how many are unread, whether it is pinned, muted or archived, and `sealed`, until 30 days after the last message or until `inbox` is turned off. Nothing else of what was said is stored. A photo sent there can be fetched for 15 minutes, with a token of its own, and is deleted an hour later.
- **`sealed`.** The server closes the words with the public identity keys of the person's devices as they arrive and forgets what it closed them with, so neither the database nor whoever carries the push can read them; the app opens them with its private key (`server/internal/crypto/seal.go`, `mobile/data/crypto/seal.ts`). An account with no device keys gets no `sealed`. It covers what is at rest here and is **not** end-to-end encryption: Meta holds these conversations, Composio carries them, and they pass through this server's memory when it looks, opens and answers.
- **At Composio.** It keeps logs of the calls it makes, with what went in and came out, unless Zero Data Retention is on for the project. Turn it on, where the plan has it, before offering these conversations to people.

**Events.** Linking an account turns on the events that are about the person; the ones about a repository or a board wait for one to be chosen, and the ones about a whole workspace are off.

| Service | On when linked | To turn on |
|---|---|---|
| Google Calendar | `starting_soon` (10 minutes before), `event_created` | |
| Gmail, Outlook | `new_message` | |
| Calendly | `meeting_booked`, `meeting_canceled` (needs a paid Calendly plan) | |
| Trello | | `assigned`, `new_card`, `comment`, by board |
| Linear | | `issue`, `comment`, of the public teams |
| Notion, Google Drive | `comment` | |
| GitHub | `assigned` | `pull_request`, `issue`, `commit`, `star`, by repository |
| Slack | `direct_message` | |

Each becomes an `app_event` in the person's activity and a push, never for what they did themselves. Unread ones of the same kind, in the same place, are one entry: `people` counts them, `preview` is the latest, and the pushes follow the pace of the story ones above. A calendar event about to start always stands on its own. `url` in `detail` opens it, `https` and one of the service's own hosts only.

One line is kept: a title, who it was, the start of a Drive comment. The body of an e-mail and the text of a Slack message pass through the server and are dropped, and are never logged. A delivery is checked against its signature (HMAC-SHA256, 5 minutes) and told once, however many times it is sent.

`app_expired` tells the person to link an account again, or with `event` that only that one stopped.

Bot API (`/api/bot/v1`), for verified bots only:

| Method | Path | Notes |
|---|---|---|
| `GET` | `/integrations/:toolkit/users/:userId` | `{connected, granted, account?}`; `account` only when granted. |
| `POST` | `/integrations/:toolkit/execute` | `{user_id, action, arguments}` → `{data}`. The action must be on the toolkit's allowlist (`403 action_not_allowed`), the person must have granted the bot (`403 not_granted`). A refusal is `422 action_failed` with the service's answer in `detail`: nothing changed there. A `5xx` means no answer came back, so a change may have happened and must not be repeated blindly. An account that is gone at the provider is forgotten: `404 not_connected`. |

For GitHub the allowlist (`toolkits.go`) covers reading repositories, branches, labels, issues, pull requests and comparisons, and creating or updating issues, commenting, opening and merging pull requests. It has no action that deletes, writes code, or touches settings, secrets or access.

A bot sends people to link an account with `https://<link host>/b/<bot username>?connect=<toolkit>`: inside the app it opens Connected apps, which offers to link the account and to let that bot in. Opening the link allows nothing by itself.

Deleting an account revokes every connected account first.

### 14. Group events (#336)

An event is a message of type `event`, whose encrypted body holds what it is about. `POST /chats/:id/messages` takes its times next to it, in a group only (`400 invalid_event` otherwise, or when they make no sense):

```json
{ "message_type": "event", "content": "soc1g.…",
  "event": { "starts_at": "2027-03-23T18:00:00Z", "ends_at": "2027-03-23T19:00:00Z",
             "time_zone": "Europe/Lisbon", "repeat": "weekly", "reminder_minutes": 30 } }
```

`repeat` is `none`, `daily`, `weekly` or `monthly`, kept at the same hour in `time_zone` when the clocks change; a month without that day is skipped. `reminder_minutes` is optional, 1 to 10080, and shorter than the repeat: under 1440 for `daily` and under 10080 for `weekly`. An `event` message without `event` is still accepted, as older apps send it: it has no reminders and cannot be answered.

| Method | Path | Body / notes |
|---|---|---|
| `PUT` | `/chats/:id/messages/:mid/rsvp` | `{answer}`: `going`, `maybe`, `no`, or `""` to take it back. Returns `{counts: {going, maybe, no}, mine}` |
| `GET` | `/calendar/feed` | `{feed}`: the caller's calendar link as `{path, created_at}`, or `null` |
| `POST` | `/calendar/feed` | A new link. The one before stops working |
| `DELETE` | `/calendar/feed` | Ends the link |
| `GET` | `/calendar/feed/:token.ics` | No session: for calendar apps. `text/calendar` with the events the person said `going` or `maybe` to, from 30 days ago to a year ahead. `404` for a wrong or ended link. 60 requests a minute per address |

Messages of this type come with `event_rsvp` (`{counts, mine}`) in history and in `message.new`. Websocket: `event.rsvp` with `{message_id, counts}` to the group; the person who answered also gets `mine`.

The link's token is a random id signed with a key derived from `JWT_SECRET`: only the id is stored, and changing the secret ends every link. The server leaves these requests out of its access log, and a reverse proxy in front of it should do the same for `/api/calendar/feed/`.

## Error Handling

### Error Response

```json
{
  "error": {
    "code": "AUTH_INVALID_CREDENTIALS",
    "message": "Invalid phone or password",
    "details": {}
  }
}
```

### HTTP Codes

| Code | Description |
|------|-------------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 409 | Conflict |
| 429 | Too Many Requests |
| 500 | Internal Error |

### Error Codes

| Code | Description |
|------|-------------|
| AUTH_INVALID_CREDENTIALS | Invalid phone/password |
| AUTH_TOKEN_EXPIRED | Token expired |
| CHAT_NOT_FOUND | Chat doesn't exist |
| CHAT_NO_PERMISSION | No access to chat |
| USER_NOT_FOUND | User doesn't exist |
| MESSAGE_TOO_LONG | Content exceeds limit |
| RATE_LIMITED | Too many requests |

---

## Rate Limiting

| Endpoint | Limit |
|----------|-------|
| Auth | 5/minute |
| Messages | 60/minute |
| Search | 30/minute |
| Other | 100/minute |

Headers:

```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 99
X-RateLimit-Reset: 1620000000
```

## Choosing what notifies

`GET /notifications/prefs` answers with a switch for each category (`messages`, `groups`, `calls`, `stories`, `lives`, `channels`, `games`) and, in `only`, the ones that were narrowed to some people, groups, channels or games. A category that is not in `only` notifies of everybody. `PATCH` takes any of the switches and leaves the lists as they are, so an older app that turns one off and on again loses nothing.

`PUT /notifications/only/:category` `{chosen: [{kind, id}]}` replaces one list and answers with the preferences. A list with something in it turns the category on; an empty one goes back to everybody and leaves the switch alone.

| Category | `kind` it takes |
|---|---|
| `messages`, `stories` | `person` |
| `groups` | `group` |
| `calls` | `person`, `group` |
| `lives` | `person` (a host, or whoever invites), `group`, `channel` |
| `channels` | `channel` |
| `games` | `game`, by the ids of `/play/games` |

At most 200 in a list. Errors are `400 invalid_category`, `invalid_source` and `too_many_chosen`. In the answer each one also has `name`, `username` and `avatar`, under the same photo rule as everywhere else; they are missing for something that is gone, or for a group the person has left. It stays in the list all the same: if it went away with the group, the category would start notifying of everybody.

What a push comes from goes with it from the module that sends it to the notifications module (`internal/platform/pushfrom`), which takes it out before the push is queued, so neither Google nor Apple sees it. A push with nothing to say who it comes from, such as an anonymous message, does not go out in a narrowed category: it is from nobody that was chosen, and telling would say who it was. Security notices (`security`) and a no-contact period always go out.

Only the notification is held back. The message, the call on an open app and the entry in the activity tab arrive as before. The app applies the same choices to what it announces by itself: the message banner, and invitations to a table or to a live. `live.invite` carries `by_id` for that.

## Push delivery on iPhones (#477, #478, #479)

Every iPhone token goes through Expo's push service. What the server does with it:

- **Actions (#478).** Message and group pushes carry `categoryId: "yo.message"`, the category the app registers at start-up, so the notification offers Reply and Mark as read. They also set `mutableContent`, which lets a notification service extension rewrite the notification (none exists yet).
- **Text (#477).** An encrypted message reaches the server with no text. An iPhone has no background task to fill it in, so for devices registered as `ios` the server sends the generic line `New message` instead of nothing; Android keeps the empty alert because the app writes the real one. A muted chat's silent push gets no line. The decrypted text comes from a Notification Service Extension (`mobile/targets/notification-service/`, Swift): it opens the ciphertext with a copy of the keys the app keeps in a keychain group shared with it (`mobile/data/push-keys.ts`), readable after the first unlock and never leaving the device, because the extension runs with the phone locked. Locked chats have a marker instead of text, muted chats are left alone, and anything it cannot open stays the generic line. Sign-out deletes the copy. The two share a keychain group, `app.yo.messenger.push` (`keychain-access-groups` in `app.json` and in the extension's config), and not an app group: a keychain group needs nothing on the Apple portal, while only the holder of an individual Apple account can create an app group. At run time its name starts with the team id, so `PUSH_ACCESS_GROUP` and the Swift code change with `ios.appleTeamId`. The app's own group stays first in its list, because new keychain items go to the first one. If a build fails on the extension's signing, build with `IOS_NOTIFICATION_EXTENSION=0` (`mobile/app.config.js`): no extension and no shared group, and iPhones show the generic line.
- **Tickets and receipts (#479).** A ticket only says Expo took the push. The server records each accepted ticket and, 15 minutes or more later, asks `getReceipts` in batches of 300 (every 5 minutes, in memory, so a restart forgets what was pending). Errors are logged with their code in `journalctl -u yo-api`. Only `DeviceNotRegistered` removes a token. `InvalidCredentials` means the APNs/FCM credentials on EAS are wrong, not that the phone is gone, so it is logged at error level and the token is kept.

## Revoked sessions and the realtime socket (#590)

Revoking a session (`DELETE /auth/sessions/:id`, sign out the others, "not me", a PIN reset, a phone change, or logging out) kills its refresh family and the device's access token is refused immediately: every authenticated HTTP request looks up the live session, and a missing session answers `401 session_revoked`. The hub tracks the device of every WebSocket: after a revocation the server asks which devices still hold a live session and closes the sockets of the rest with close code `4001` (`session_revoked`), and `GET /ws` refuses a device with no live session (`401 session_revoked`). A failed session lookup fails closed (`503 session_unavailable`) on both HTTP and the WebSocket handshake.

`POST /auth/pin/verify` has a per-address limit of 20 requests per 10 minutes, in front of the per-account lockout, against guessing spread across accounts.

## Who may see a profile photo (#626)

One rule for every place a photo is returned (`internal/platform/contacts`): `everyone` is visible to anyone, `nobody` to no one but you, and `contacts` to someone who shares an **active** chat with you, direct or group, with no block in either direction. A pending or blocked chat does not count. It is applied to the public profile and search, the chat list, group members, message senders, the activity feed and the media file (`CanRead`), so a photo is never on one screen and missing on another. A live event sent to several people at once (a new message) carries only photos that are `everyone`. Not yet covered: channel managers, posts and stories, which still return the photo without the rule.

## iPhone calls with the app closed (#402)

`PUT /notifications/voip-token` `{token}` stores the PushKit token of the calling device (`400 invalid_token` for something that is not a token). It does not need a push token first: an iPhone whose owner refused notifications still rings (#810). The last sign-in on a phone takes the token from any other. For a ringing call the server sends a VoIP push to APNs for each iPhone that has one (`APNS_*` settings in `server/.env.example`), with `type`, `chat_id`, `caller_id`, `caller_name` and `mode`; a `call.ended` push follows when the caller gives up. Those iPhones get no banner for the call, and the websocket `call.incoming` carries `voip: "1"`, only when the server holds Apple's key.

Being connected does not spare anybody the push (#810): an open socket says nothing of who is behind it, so every device gets the call. An iPhone that CallKit could not ring (no key, Apple down after two tries, a dead token) gets a banner with sound instead, and with the app open it rings there. The ring and the missed call share the collapse key `call-<chat_id>`, so one takes the place of the other.

## Declined, missed and ended calls

Over the websocket, all with `{type, chat_id}`:

- `call.declined` goes to the caller when everyone they rang said no (`POST /chats/:id/call/decline`), so their phone stops calling at once. Not sent while someone is still being rung, nor once two people are talking.
- `call.ended` goes to the phones still ringing when the call ends, and to whoever declined it or left before, whose conversation still offers to join. An Android phone with the app closed gets it as a silent data push, with the ring's collapse key, so that it replaces a ring that has not been delivered yet.
- `call.left` `{chat_id, user_id}` goes to those who go on when somebody hangs up, or has been out of the room for 45 seconds. The SFU only says that a person is not there, which is also what a lost connection looks like: without this event an app waits 30 seconds for them. The token answer says `tells_left: true` when the server sends it.

When a call ends without anyone having answered, the people still being rung get a push: the caller's name, "Missed call" or "Missed video call" in their language, category `calls`, data `type: "call.missed"` and `chat_id`. Tapping it opens the conversation.

## PIN key backup

All under `/api`, signed in. Binary values are base64url. See
[encryption](../security/encryption.md#pin-key-backup). Without
`KEY_BACKUP_SECRET` every route answers `503 backup_unavailable`.

| Method | Path | Body | Answer |
|---|---|---|---|
| GET | `/keybackup` | | `{exists, has_blob, salt, kdf, attempts_left, locked_until?, updated_at?}` |
| POST | `/keybackup` | `{salt, kdf, auth_key, write_token}` | `{server_key}`; first setup is allowed; replacing an existing backup requires `X-Account-Pin` when the account has a PIN |
| PUT | `/keybackup/blob` | `{write_token, blob}` | `204`; `403 bad_token` with another token |
| POST | `/keybackup/unlock` | `{auth_key}` | `{server_key, blob}`; `403 wrong_pin` / `429 locked` with `{attempts_left, locked_until?}`; `410 backup_wiped` after the last; 60 an hour per IP |
| DELETE | `/keybackup` | | `204`; requires `X-Account-Pin` when the account has a PIN |

## Conversations imported from WhatsApp (#771)

All under `/api`, signed in, and only ever about one's own imports. The phone
seals everything before sending it; see
[encryption](../security/encryption.md#conversations-imported-from-whatsapp).
`IMPORTS_MAX_BYTES` is the room each account has, text and files together (1 GiB
by default). With `0`, every route that stores answers `503 imports_unavailable`
and imports stay on the phone.

| Method | Path | Body | Answer |
|---|---|---|---|
| GET | `/imports` | | `{imports: [{id, meta, parts, files, bytes, complete, created_at, updated_at}], used_bytes, max_bytes}` |
| PUT | `/imports/:id` | `{meta, complete}` | `204`; `:id` is a UUID the phone chose, `meta` is base64url, at most 128 KiB. Creates it or replaces its header. `409 too_many_imports` after 200 |
| GET | `/imports/:id/parts/:seq` | | `{data}` |
| PUT | `/imports/:id/parts/:seq` | `{data}` | `204`; base64url, at most 700 KiB, at most 5000 parts. The same part again replaces it. `413 imports_full` |
| POST | `/imports/:id/files` | `{media_ids}` | `204`; ties files already uploaded by this account to the import, so that they live as long as it does. `413 imports_full` |
| DELETE | `/imports/:id` | | `204`; the parts and the files go too |

An import of somebody else, like one that does not exist, is `404 import_not_found`.

**Asking the other people.** The request is a message of type `import_request`
sent with `POST /chats/:id/messages`, its body encrypted like any other. One every
3 seconds and 20 an hour (`429`); `403` in a chat with oneself or one not accepted
yet. In history it carries `import_answers: {ours, not_ours, mine?}`. In a chat of
two the other person answers. In a group only its admins do (moderators do not),
and one yes is enough; an admin who imports sends no request.

| Method | Path | Body | Answer |
|---|---|---|---|
| PUT | `/chats/:id/messages/:message_id/import-answer` | `{ours: true \| false}` | `{ours, not_ours, mine}`; answering again replaces the answer. `403 own_import_request` for the one who asked, `403 import_answer_admins_only` in a group for who is not an admin |
| GET | `/import-requests` | | `{requests: [{chat_id, message_id, ours, not_ours}]}`: one's own requests and where they stand |

Everyone in the chat gets the WebSocket event `import.answered`
`{message_id, user_id, is_ours, ours, not_ours}`; the one who asked gets a push
when not connected.

## Terms of Use

`POST /terms/accept` `{version}` records on the account that it accepted a version of the [Terms of Use](../security/terms-of-use.md): `204`. The version is the date it took effect (`2026-12-26`). One that was never published is `400 unknown_version`. Accepting the same one again keeps the first time. The record goes with the account.

The app asks before registration, so it sends this once somebody is signed in, and tries again on the next start if it fails. No other route refuses anybody for not having accepted: the question is asked by the app.

**Changing the terms:** edit `mobile/data/terms/{pt,en}.ts`, set the new date in `TERMS_VERSION` (`mobile/data/terms/model.ts`) and add it to `versions` in `server/internal/modules/terms/model.go`, run `bun scripts/terms.mjs` in `mobile/` to write the pages in `docs/`, and publish the server before the app. Everybody is asked again on the next start. For a correction that changes nothing for anyone, leave the date as it is.

## Sticker sounds (#462)

A sticker may have one short sound. Upload it as ordinary media (`audio/*`, at most 300 KB, `duration_ms` at most 6000), then link it:

- `PUT /stickers/:id/audio` `{media_id}` links a sound you uploaded to one of your own stickers; `DELETE /stickers/:id/audio` removes it. Both return the pack. A sticker that is not yours is `404 pack_not_found`, a file that is not yours `400 sticker_media_not_found`, a file that is not a short small audio clip (or a custom emoji) `422 invalid_sticker_audio`.
- A sticker carries `audio_media_id`, `audio_url` and `audio_duration_ms` when it has a sound. Packs may take `audio_media_id` per sticker, and `POST /stickers/favorites` takes `audio_media_id` to keep the sound of a sticker someone sent (it is copied, like the image).
- To send it, link both files to the message (`media_ids: [image, sound]`) and put the sound's address in the body beside the image's (`{"url": ..., "caption": "", "audio": ...}`). Only the people in the chat can fetch either file, and both close with the message (deleted or expired). An app that does not know `audio` shows the sticker as before.
- Copying a file to your own library (`Duplicate`) now requires that you can already read it; before, any media id could be copied.

## GIF search (#751)

`GET /gifs/provider` → `{provider: {name, key}}`, or `{provider: null}` when `KLIPY_API_KEY` is empty. Signed-in accounts only, and never cached by anything in between.

The app calls the provider itself with that key. Its rules leave out going through our server and keeping copies of the files, so nothing about a search reaches us, and the server has no list of what was sent. `name` is `klipy`; an app that does not know a name shows no search. The key ends up in every phone, so it is not a secret: limit it in the provider's panel, and turn its ads off there.

A GIF from the search travels as an ordinary text message, inside the encrypted body, as a link with its size. A GIF from the phone is a photo (`image`) whose encrypted body also says `gif: true`.

## Web games (#753)

`GET /webgames` → `{games: [{id, release, name, about: {pt, en}, url, entry, cover, line, orientation, players: {min, max}, permissions, age_rating, size}], pages: […]}`. `pages` are pages of the house that are no games, like the mirror where one's character is made (`"unlisted": true` in the manifest): the same fields without a cover, and never shown in a list. Signed in only. `url` is the folder of the game, `/g/<id>/<hash>/`; `entry` and `cover` are files in it, and in `cover` the app puts each person's theme in the place of `{hue}` and `{scheme}`. `line` is the line the app draws over the cover.

`GET /g/:id/:hash/:file`, at the root of the server and for anyone: the page of a game has nothing to sign in with. The hash is that of the content and of the rules it goes out with, so each file is kept for a year. They go out with the rules in `internal/modules/webgames/closed/`: no origin, no storage, no camera or location, and nothing within reach but their own folder. 6000 requests a minute for each address. The games of creators go out from the same place, with folders (`/g/:id/:hash/*file`), and only open inside the app (see below).

`GAMES_ORIGIN` (`https://games.example`) puts the games on another domain that points at this same server. Empty, they come from this one. If it is not an address like that, with no slash at the end, the server does not start.

A play that is sent travels as a normal `game` message, inside the encrypted body, with `game: "web"`. The server does not know which game it is, nor what was done in it.

## Creators (#753, #754)

What people from outside the team make: games, mods, themes and filters. The formats, the seal, every route and every shape are in the reference, [creators.md](creators.md); this is where each group is and who may call it. Code: `server/internal/modules/creators`, the checks in `internal/platform/creations`, the files in `internal/platform/packstore`. Without `CREATIONS_SIGNING_KEY` in prod all of it answers `503 creations_off`, and the games of the team go on.

| Routes | Who | What |
|---|---|---|
| `POST /creators/login`, `/creators/login/poll` | anybody, by address (20 in 10 minutes to ask, 240 a minute to poll) | a command line asks to be let in, and gets its token once somebody says yes |
| `GET /creations/revoked`, `/creations/keys` | anybody | the signed list of what no phone runs any more, and the public keys |
| `/creators/me`, `/creators/by/:handle`, `/creators/login/:code`, `/creators/computers` | signed in | the account of a creator, and letting a computer in or out |
| `GET`, `POST /creators/answers` | a creator, signed in in the app, also with a closed account | what they say back to the team, and what it answered. 3 waiting at a time and 5 a day |
| `/creators/uploads`, `/creators/creations`, `/creators/versions`, `/creators/dev`, `/creators/computers/this` | a creator, signed in or with `Authorization: Creator zwc_…` | sending and following what is theirs. This is all that the token of a computer opens (`RegisterCreators` in `routes.go`), and a test asks every other route with one |
| `/creations`, `/creations/:id/…` | signed in | the gallery, favourites, blocks, reports, progress and boards |
| `/creators/dev/:session`, `/creators/dev/:session/log` | the account that opened the session | a phone tries what is still on a computer |
| `/testing` | signed in | what somebody was invited to test |
| `/admin/creations`, `/admin/creators` | the team | the review: see [admin panel](admin-panel.md) |

At the root of the server, for anybody: `/g/:id/:hash/*file` (games), `/m/:id/:hash/*path` (the rest), and the pages under `/z`. A file has the hash of its whole package in its address, so it is kept for a year. Those of `/m` are data: opened in a browser, none of them is a page or runs anything. A page of a creator's game opens inside the app and in no browser.

**Uploads** go file by file, by hash, in blocks of 8 MB as `application/octet-stream`. They do not count in the 300 writes a minute of an account, and have 6000 of their own.

**The pages.** `/z` lists everything in the gallery with a link to each, which Apple asks for (4.7.4), and `/z/index.json` is the same for machines. `/z/:id` is the page of one: picture, who made it, age, and what it may do in words. `/z/@:handle` is the one of a creator. `/z/login/:code`, `/z/dev/:session` and `/z/test/:code` only open the app and look nothing up. While the gallery is not open they show the games of the team alone.

**What is counted.** One number for each creation: how many people said yes to it. A person counts once in 30 days, by a keyed hash in Redis that nothing else remembers. No table says who has what, and a creator sees no other number of the gallery.

### What the mods of a chat share

`POST /chats/:id/shared` `{body}` → `201 {seq, created_at}` and `GET /chats/:id/shared?after=&limit=` → `{entries: [{seq, sender_id, body, created_at}], first}`, oldest first, up to 200. `body` is a `soc1.` or `soc1g.` envelope as messages demand it, up to 64 KB. `seq` goes up by one for each entry of that chat, so a gap is something missed; `first` is the lowest one there still is for whoever asks, the number after the last one when there is none for them, and 0 only where nothing was ever shared. The socket event `chat.shared` takes the entry to everybody in the chat, with `chat_id` in the frame. It makes no notification, no unread mark and no line in the list of chats.

Who may write is decided by the rules of a message: `404 not_found` outside the chat, `403 cannot_write` (muted, blocked, only admins write, not accepted yet), `400 not_sealed`, `413 too_big`, `429 rate_limited` over 160 a minute for each person and chat. A chat keeps the last 2,000, up to 4 MB of them, for 180 days. Whoever came to a group that hides its past sees what came after them.
