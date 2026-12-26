# 💬 Messaging Details

> Complete documentation for all messaging features and small details.

---

## 1. Message Filters

### Filter Bar

| Filter | Icon | Description |
|--------|------|-------------|
| All | 💬 | All messages |
| Unread | 🔵 | Unread messages |
| Starred | ⭐ | Starred/favorite messages |
| Media | 🖼️ | Media only |
| Documents | 📄 | Documents only |
| Links | 🔗 | Links only |
| Audio | 🎵 | Voice notes, audio |

### Usage

```
Chat → Search → Filter bar
     ↓
[All] [Unread] [⭐] [🖼️] [📄]
     ↓
Tap filter to apply
```

---

## 2. Message Options

### Long Press Menu

| Action | Description |
|--------|-------------|
| Reply | Reply to specific message |
| Copy | Copy text |
| Forward | Forward to another chat |
| Star | Add to favorites |
| React | Add reaction |
| Delete | Delete message |

### Swipe Actions

Message actions open on long press. Swiping a message to the right replies to it.

---

## 3. Media Sending

### Media Types

| Type | Max Size | Formats |
|------|---------|--------|
| Image | 25MB | JPEG, PNG, WebP, GIF |
| Video | 100MB | MP4, MOV, AVI |
| Audio | 25MB | MP3, WAV, M4A |
| Document | 100MB | PDF, DOC, ZIP |
| Voice Note | 25MB | M4A |

### Media Preview

- Grid view for multiple
- Crop before send
- Quality selection
- Caption addition

### Media Area Components

```
📷 Camera     → Take photo/video
🖼️ Gallery   → Select from device
🎤 Voice     → Voice note
📍 Location  → Send location
👤 Contact   → Send contact
📄 Document  → Attach file
```

### Where they open

"+" opens the attachments where the keyboard is, at the same height, so the conversation does not jump. Under them is the row of games, where the conversation can have them. The same button gives the keyboard back.

The face in the message field opens emojis and stickers in one tap. It is always there, also with something written:

- **Emojis**: the last ones used first, then every group. A tap writes one where the cursor is, and a long press on a hand or a person gives the skin tones. The key at the top deletes a whole emoji, and keeps deleting while it is held.
- **Stickers**: opens on the last ones used, or on the first pack that has any. The tray stays open after one is sent.
- The tray remembers which of the two was open. Pulled up, it shows more; pulled down, it closes.

The app does not show the latest photos here. It does not ask for access to the photo library, and "Photos and videos" opens the phone's own picker.

---

## 4. Sticker Support

### WhatsApp Sticker Compatibility

**Import from WhatsApp:**
- ✅ Import .wasticker files
- ✅ Import from WhatsApp media
- ✅ Use without conversion

**Export:**
- ✅ Export as .wasticker
- ✅ Export as PNG pack
- ✅ Share to other apps

### Sticker Features

| Feature | Supported |
|---------|----------|
| Animated stickers | ✅ |
| Static stickers | ✅ |
| Sound stickers | ✅ |
| Sticker packs | ✅ |
| Custom packs | ✅ |

### Sticker API

```http
POST /api/stickers/import
{
  "source": "whatsapp" | "telegram" | "file"
}

POST /api/stickers/export
{
  "pack_id": "uuid",
  "format": "wasticker" | "png"
}
```

---

## 5. Message Input

### Input Features

- Character count
- Emoji picker
- GIFs, from the phone or from the search
- Translate button
- Voice recording

### Input Menu (Long Press)

```
📷 Media
🎤 Voice
📍 Location
👤 Contact
📄 Document
🎭 Sticker
```

---

## 6. Message Bubbles

### Bubble Styles

| Style | Description |
|-------|-------------|
| Standard | Default WhatsApp style |
| Compact | Less padding |
| Bubble | Rounded corners |
| Square | Square corners |
| Minimal | Text only |

### Bubble Colors

- Custom background color
- Gradient support
- Opacity control

---

## 7. Link Preview

### How it works

- While a message is being written, the sender's device reads the first link's page and shows a card above the composer: thumbnail, site, title and description. The **X** sends the message without it.
- The card travels **inside the end-to-end encrypted message**, next to the text. The server never learns which link it is, and the receiver never fetches the page to draw the card. When the card is added after sending, the server can tell that the message has a link, but not which one.
- The thumbnail is shrunk on the sender's device to a small JPEG (at most 32 KB) and sent as a data URI.
- A send never waits for a page. If the card is still being made, the message goes at once and says so, and everyone sees a placeholder where the card will be. The sender's device finishes the card and puts it in the message; the placeholder becomes the card without anyone being notified again and without the message showing as edited.
- When the page has no card, the sender's device says that too and the placeholder goes. It also goes on its own 20 seconds after the message was sent. A card that arrives later still shows.
- A card that could not be added (no connection, app closed) is added the next time the sender opens the chat, within 24 hours of the message.
- The receiver keeps the words it already read and takes only the card, and only when the card is for the link in those words. Changing what a message says is an edit, and shows as one.
- No card is built in chats with **Confirm before opening links**, since reading the page would be opening it. Editing a message keeps its card while the link stays in the text.
- Tapping the card opens the link in the in-app browser (see the in-app browser, #348); on Android the page starts loading on press-in.

### Body format

A text message without a card is the text itself. With a card, the plaintext sealed in the envelope is:

```json
{"zl1": {"text": "see https://example.com", "preview": {
  "url": "https://example.com/",
  "title": "Page title",
  "site": "Example",
  "description": "Optional",
  "image": "data:image/jpeg;base64,…"
}}}
```

A receiving device checks the card before showing it: only `http(s)` URLs, a title is required, lengths are capped, and the image must be a small inline JPEG, PNG or WebP. Notifications, the chat list, reports and bots read only `text`.

A message whose card is on the way carries `wait` in place of `preview`:

```json
{"zl1": {"text": "see https://example.com", "wait": 1}}
```

The same message with its card is sealed again and sent to `PUT /chats/:id/messages/:message_id/card` (see [`api.md`](../tech/api.md)). An app from before this shows the text first and the card when it comes.

### In channels

Channel posts are not end-to-end encrypted, so the card is stored on the post. It is still made by the author's device: neither the server nor the followers read the page. The thumbnail is uploaded like the channel's other pictures, and a card never names a picture on another site. Editing the link of a post makes a new card, and a card shows only while its link is the one in the text.

---

## 8. Status Indicators

### Per Message

| Indicator | Icon | Meaning |
|-----------|------|---------|
| Sending | ⏳ | Clock |
| Sent | ✅ | Single check |
| Delivered | ✅✅ | Double check |
| Read | 🔵 | Blue double check |
| Failed | ⚠️ | Retry |

### Chat Level

- Typing indicator (...)
- Recording indicator
- Online status
- Last seen

---

## 9. Reply & Forward

### Reply Bar

When replying, shows:
- Quoted message preview
- Original sender name
- Editable reply

### Replying to Several Messages

Select two or more messages (up to 10) and tap reply. The composer lists one
quote per message, in conversation order; each can be removed, or all cancelled.
The sent message shows every quote, and tapping one goes to its original.

- Text only: a photo, voice note or attachment sent meanwhile goes without a
  quote, and the quotes stay in the composer for the text.
- The first quote is `reply_to_id`. The others travel as message ids inside the
  end-to-end encrypted body, so the server does not learn them. Older versions
  of the app show the first quote only.

### Forward Menu

- Forward to multiple
- Forward as copy (no sender)
- Forward with caption

A photo, video, voice note, sticker or document goes with its file and its key,
sealed again for the new chat, and the file gets its full time on the server
again. When the server no longer has it, the phone sends its own copy, if it
kept one. One message that cannot go does not hold back the others: the app
says how many were left.

There is no *Forward* for what would arrive empty or was not meant to leave:
messages with a view limit (not even their caption, which is not copied either), deleted messages, files
still being sent, and locations, contacts, polls, events, games, nudges and
winks. In a selection, those stay and the rest go.

### Sending From Another App

*Send to… › ZwoSocial*, in any other app, opens a list like the *Forward* one,
with what was shared at the top and a field for a caption or a message. Up to
five chats and the story can be ticked together.

- **Chats:** photos, videos, documents, text and links, up to 30 files. Each
  file is uploaded once, whatever the number of chats, and goes end-to-end
  encrypted like any other. The limit is the chat's own, 25 MB: a longer video
  is made smaller first, a larger document is named and stays behind.
- **Story:** opens the story editor with up to 6 photos and videos, 3 of them
  videos, or with the text. Nothing is published before it is confirmed there.
- **Stickers:** when every file can be one, the list also offers to make
  stickers of them.
- **A conversation exported from WhatsApp** opens its import instead.
- A chat request not yet accepted, and a group that does not take that kind of
  message, are shown and cannot be ticked.

On an iPhone this works for a file opened or copied to ZwoSocial from the share
sheet. See [the app's documentation](../tech/mobile-rn.md#receiving-from-other-apps).

---

## 10. Message Search

### Global Search

```
Search bar → Search messages
           ↓
Results grouped by chat
     ↓
Highlight match
     ↓
Jump to message
```

### Search Filters

| Filter | How |
|--------|-----|
| From me | from:me |
| Has media | has:media |
| Date range | date:2026-01-01 |
| Links only | has:link |

---

## 11. Message Actions

### Quick Actions

| Action | Gesture |
|--------|---------|
| Reply | Swipe right |
| Copy | Tap twice |
| Forward | Long press → Forward |
| Star | Swipe left |
| Delete | Long press → Delete |

### Edit Mode

- Select multiple messages
- Bulk forward
- Bulk delete
- Bulk star

---

## 12. Chat Settings (Per Chat)

### Per Chat Options

- Mute notifications
- Custom wallpaper
- Pin chat
- Archive chat
- Delete chat
- Block user

### Customization

- Per-chat wallpaper
- Per-chat notification sound
- Per-chat mute duration

---

## 13. Message Reactions

### Reaction Bar

```
❤️ 😂 😮 😢 😡 👍 👎 🔥 🎉 😍 👏 🙌 💪 🙏 😇
```

### Adding Reactions

- Tap once to add
- Long press for more
- See who reacted

---

## 14. Voice Messages

### Voice Features

- Waveform visualization
- Playback speed (0.5x, 1x, 1.5x, 2x)
- Skip 10s forward/back
- Background play

### Recording

- Hold to record
- Slide to cancel
- Lock recording (slide lock)

---

## 15. Emoji & GIF

### Emoji Picker

- Categories
- Recent
- Search
- Custom

### GIFs (#751)

The tray has a GIF tab between emojis and stickers.

- **From the phone.** The file goes as it is, still moving, encrypted with its own key like a photo, with a caption if you want one. The limit is 10 MB. The last 24 you sent stay in *Your GIFs*, on this phone only, to send again; press and hold one to take it off, and signing out takes them all. A GIF someone sent you is added with *Save GIF*, in the message's menu.
- **From the search.** Trending GIFs and search by keyword, from [KLIPY](https://klipy.com). It is only there when the server has a key (`KLIPY_API_KEY`, see [the API](../tech/api.md)). The provider allows neither copies nor requests through our server, so the phone talks to it directly and the message carries the link, inside the encrypted body.
- **Asking first.** Before the first search, and before showing the first GIF someone found there, the app says what KLIPY gets (the words searched for and the network address) and asks. *Settings → GIFs from KLIPY* takes it back.
- **Links from elsewhere are never loaded.** Only the provider's own file addresses, over https. A link to another place would tell its owner the reader's network address, so it stays as text. The same goes for photos, videos, voice notes, stickers and documents: a file inside a message is only ever asked of our own server. An app from before this shows the link as text too.
- **Reduced motion.** With it on, a GIF stands still until it is opened.
- A GIF from the search cannot be forwarded to a story, which would be a copy.

---

## 16. Group Events (#336)

"+" → Event, in a group. An event has a name, a day and time in a time zone, how long it lasts, whether it repeats (every day, week or month), a reminder, a place, a description, and a call: the group's own, or a link.

- **The card** shows when it is on the reader's clock, how many said *Going*, *Maybe* and *No*, and the reader's own answer. A second tap takes the answer back. Whoever makes the event is going.
- **From 5 minutes before** it starts until it ends, the card says so and has a button into the call.
- **Reminders** go to whoever said *Going* or *Maybe*: one before it starts, if the event has one, and one when it starts. They are entries in the Activity tab too.
- **Without a network**, an event waits in the outbox like a text, and an answer shows at once and is sent later, also after the app is closed.
- **Your calendar.** Tapping the card gives *Add to my calendar* (the phone's own form, filled in; the app does not read the calendar) and *Share as a file*, an `.ics` made on the phone with everything in it.
- **A calendar link.** *Settings → Events in your calendar* gives a private address that Google Calendar, Apple Calendar or Outlook can follow. It can be changed or turned off, which ends the old one.
- Deleting the message for everyone cancels the event. An answer is for all the times a repeating event happens. A forwarded event is a copy: it can go into a calendar, but nobody counts its answers.

### What the server knows

The event is a message like any other, end-to-end encrypted: its name, place, description and link are never readable by the server. Next to the message the app sends in the clear only what reminders need: start, end, time zone, how it repeats and how long before to remind. The server also keeps who answered what, to count and to remind.

That is why a reminder says "An event starts in 30 min" with the group's name, and an entry from the calendar link says "ZwoSocial event": the server has nothing more to say. The `.ics` made on the phone does have the name.

Others in the group get the numbers, not who answered what.
