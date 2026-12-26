# 📱 Stories (Estados)

> Complete documentation for Instagram-like Stories with filters and audio.

---

## Overview

| Feature | Status | Description |
|---------|--------|-------------|
| Photo Stories | ✅ | Photo with filters |
| Video Stories | ✅ | Auto-play videos |
| Audio Stories | 🎵 | Voice/note as story |
| Animations | ✨ | Auto-play animations |
| "Listening" | 🎵 | Currently playing song |
| Filters | 🎨 | Image filters |

---

## 1. Story Types

### 1.1 Photo Stories

**With Filters:**
- Take photo → Apply filter → Share

**Filters Available:**

| Filter | Effect |
|--------|-------|
| Normal | No effect |
| Clarendon | Boosted darks, brightens |
| Gingham | Warm, bright |
| Moon | Grey, cool |
| Lark | Oversaturated darks |
| Reyes | Vintage, bright |
| Juno | Green shadows |
| Slumber | Desaturated, warm |
| Crema | Vintage, warm |
| Ludwig | Slight light leak |
| Aden | Pink tones |

### 1.2 Video Stories

- Auto-play with sound
- Tap to pause
- Swipe to skip

### 1.3 Audio/Voice Stories

| Type | Description | Duration |
|------|-------------|----------|
| Voice Note | Record voice | 30s max |
| Music | Playing song | Full song |
| Audio File | Import audio | 60s max |

---

## 2. "Now Listening" (MSN Style)

### Music Status

Show what you're listening to:

```json
{
  "story_type": "music",
  "media": {
    "song": "Song Title",
    "artist": "Artist Name",
    "album": "Album Name",
    "album_art": "url",
    "duration": "3:45",
    "source": "spotify" | "apple" | "local"
  }
}
```

### Display

- Album art as background
- Song info overlay
- Swipe for next song

### Synced Music

| Source | Supported |
|--------|-----------|
| Spotify | ✅ |
| Apple Music | ✅ |
| Deezer | ✅ |
| Local Files | ✅ |

---

## 3. Story Creation

### Full Screen Camera

```
📱 Full Screen Camera
├── [Flash] [Flip] [Timer] [Speed]
├──
├──    [    ] (viewfinder)
├──
├── [Gallery] [Stickers] [Text]
├──
└── [Capture]
```

### Quick Capture

- Tap: Take photo
- Hold: Record video
- Speed: 0.3x, 0.5x

### Effects

The sparkles button in the story and reel camera opens the effects. In each one a line of questions goes up the side of the picture and stops at one after another: the camera moves in, the picture darkens and an answer comes out at random. At the end a card shows them all together.

| Effect | Questions |
|--------|-------------|
| My next life | Gender, age, height, weight, job, country, relationship, first letter |
| My year | Lucky month, trip, achievement, relationship, money, word of the year |
| My secret identity | Power, weakness, animal, element, era, mission |
| My soulmate | First letter, age, height, job, star sign, meeting, month you meet |

- Choosing one opens the front camera; it can be turned round. One tap records for as long as the effect takes, at most half a minute, and it stops on its own. The answers are new each time, and are not shown before they come out.
- Nothing about the person is looked at: there is no face recognition, and the answers are only chance.
- In the editor *Effects* takes it off and puts it back, and *Trim* cuts the effect together with the clip. The layout tool is there only without it.
- A filter can be on at the same time, and can be changed while it records. It is in the picture, and the effect goes over it. In a browser there are no effects.

The phone records what the lens sees with its filter, and without the effect. On a phone that is too weak to film through a filter, the filter goes on the clip as it is sent (`data/effect-render.ts`), so the effect is over it in both. A recording that ends early, because the app was left or the phone is full, is published with the effect up to there. The words are in `data/effect-words.ts`, what each effect asks in `data/effect-decks.ts`, the movement as plain numbers in `data/effect-motion.ts`, and the two see-through pictures it moves are drawn by `data/effect-sheets.ts`. The camera and the editor show those over the clip (`components/camera/effect-stage.tsx`), by the clock of whichever player shows it (`hooks/use-clip-clock.ts`), and on publishing the server draws the same pictures with the same numbers into the video (`POST /media/compose`, see `docs/tech/api.md`). A server that cannot do it answers so, and the button does not appear.

A new effect is one more entry in `effect-decks.ts`, with its words in both languages.

### Editing

| Feature | Description |
|--------|-------------|
| Text | Add text overlay |
| Stickers | Add stickers |
| Draw | Draw on story |
| Filters | Apply filters |
| Crop | Resize |
| Trim | Trim video |
| Layout | One shrunk over its blur, or up to six photos and videos (at most three of them videos) in a grid or scattered |

All the tools are in one row above the share bar. Opening one puts its choices in that same place, with *Done* to go back; the picture keeps the rest of the screen.

**Layout.** What comes from the library and is not the shape of the screen starts whole, over its own blur; what the camera shot fills the screen. Drag, pinch and turn it directly on the story, or choose *Whole* / *Fill the screen*. In a grid the fingers choose which part of each photo shows. The background is the first item blurred, or a colour.

The places are plain numbers (`data/story-layout.ts`) shared by the editor, the picture the phone writes (`data/bake-layout.ts`, photos only) and the video the server makes (`POST /media/compose`, see `docs/tech/api.md`), so what is on screen is what is published. Where the server has no `ffmpeg`, videos only fill the screen.

---

## 4. Animation Stories

### Auto-Play Animations

| Type | Description |
|------|-------------|
| Auto | Animation plays automatically |
| Loop | Seamless loop |

### Animation Sources

- Built-in animations
- Import from GIF
- Use video

### Technical

```
Animation: MP4/WebM
Duration: 3-15 seconds
Auto-play: Yes
Sound: Optional
```

---

## 5. Story Features

### Viewing

```
Swipe: Next/Previous story
Tap Left: Previous
Tap Right: Next
Hold: Pause
Double Tap: Like/React
Long Press: Message privately
```

### Reactions

| Gesture | Reaction |
|--------|----------|
| Double Tap | ❤️ |
| Long Press | Reaction picker |

### Sharing

- Share to chat
- Forward to story
- Save to gallery

### Collaborative stories

One story several people add to. Start one from *Stories → the people icon*,
pick up to nine contacts, and add your own photo, video or text to it.

- **One audience.** It is the owner's: Everyone, Contacts or Close friends,
  chosen when it is started. A part reaches the owner's audience and the other
  collaborators, not the contacts of whoever added it. It ends with the
  collaborative story (1 to 72 hours, default 24), and parts can only be added
  while it is live. Its card says how long is left ("Ends in 5h"), and when it
  ends it leaves the Collaborative stories page and the invites badge at once,
  without a refresh.
- **Who is shown.** Every contributor's avatar and name appear under the
  header while it plays; the part on screen has a ring. Someone you blocked,
  or who blocked you, is left off the list you see.
- **Invites wait for a yes.** An invited person sees the invite on the
  collaborative stories screen and accepts or declines it. Until they accept
  they cannot add to it, do not watch it as a collaborator, and only the owner
  sees them on the list, marked as pending.
- **Watched in order.** The parts play together, oldest first.
- **Collaborators** are chosen from the owner's contacts (an active direct
  chat, no block either way) and are told with a push. The owner can invite
  more, up to ten people in all counting pending invites, and remove anyone;
  inviting someone already there changes nothing. Removing someone also
  removes what they added.
  Anyone else can leave, and what they added stays. The owner ends the whole
  story, which removes every part.
- **What does not apply.** Parts cannot be anonymous, kept as a Moment, or
  limited with *Only share with* / *Hide from*: the share step is skipped.
- **Blocks.** Someone who blocked a contributor does not see what that person
  added, even inside a story they would otherwise watch. A block between the
  owner and a collaborator, either way, ends that collaborator's place: they
  can no longer add to it or watch the others' parts.

```http
POST   /api/story-collabs                 {"title", "visibility", "ttl_hours", "collaborator_ids": []}
GET    /api/story-collabs                 live ones you are in or invited to ("invited": true)
GET    /api/story-collabs/:id
POST   /api/story-collabs/:id/members     {"user_ids": []}        owner only
POST   /api/story-collabs/:id/accept                              accept an invite
DELETE /api/story-collabs/:id/members/:uid                         owner removes; your own id leaves or declines
DELETE /api/story-collabs/:id                                      owner only
POST   /api/stories                       {..., "collab_id": "<id>"}
```

Each part is an ordinary story with `collab_id` and a `collab` roster, so
reactions, comments, polls and views work as on any story.

### Who reacted and commented

A reaction or a comment on your story reaches you as a notification and in the
Activity tab, with the emoji that was used. Many people make one line and one
notification (*Ana and 30 others reacted to your story*). It opens the story on
its viewers, where whoever reacted comes first and one emoji can be picked out,
or on its comments. When your stories end, one quiet entry says how they did.
The button on someone else's story shows the emoji you used: a tap takes it
back, a long press picks another.

### Resharing a mention (#655)

When a story names you, in a mention sticker or as an @handle in its
caption, the viewer says so under the header (*You were mentioned…*, which
opens who did it and where; a mention in a comment shows there too). If its
author allows it, an **Add to status** button above the reply box opens the
editor on the same photo or video, with its caption ready to change. The
story you publish is yours, with its own audience, and starts without the
original's comments, reactions or views.

- **The author decides.** *Allow people I mention to reshare* is on each story's
  share step, and its default is under *Settings → Privacy → Mention
  resharing*. Switched off, the people mentioned still see *You were
  mentioned…* but not the button, and the server refuses the reshare.
- **The original's protections hold.** A reshare never reaches anyone the
  original's author blocked, was blocked by, or hid the original from, even
  after the original is deleted. The original's author can always watch it.
- **What cannot be reshared.** Anonymous stories, text and voice stories,
  stories that ended, and reshares themselves. A reshare cannot be anonymous,
  kept as a Moment or saved as a draft.
- **Where it came from.** The reshare's header says *Reshared from a mention*;
  tapping it opens a sheet with the audience and a row that opens the
  original while you may still watch it. The original's author gets an
  activity entry (*added your story to their status*) and a push in the
  `stories` category.

```http
POST   /api/stories     {..., "reshared_from_story_id": "<id>"}     403 reshare_not_allowed when refused
POST   /api/stories     {..., "allow_mention_reshare": false}       absent: the account default
PATCH  /api/users/me    {"story_mention_reshare": false}
```

A story read back carries `mentions_me` and `mention_kind` (`sticker`,
`caption` or `comment`), `allow_mention_reshare`, `can_reshare`, and on a
reshare `reshared_from` (`author_id`, `author_name`, `author_username`,
`author_avatar`, and `story_id` only while the original exists and you may
watch it).

---

## 6. Story Analytics

### For Creators

```json
{
  "story_id": "uuid",
  "views": 150,
  "unique_viewers": 120,
  "replies": 5,
  "shares": 10,
  "saves": 3,
  "links_clicks": 2
}
```

---

## 7. Story Settings

### Privacy

| Setting | Description |
|--------|-------------|
| Public | Everyone can view |
| Contacts | Only contacts |
| Close Friends | Close friends only |
| Custom | Selected users |

### Duration

| Setting | Hours |
|--------|-------|
| Default | 24h |
| 6 hours | 6h |
| 12 hours | 12h |
| 3 days | 72h |

---

## 8. Moments

A moment is a story its author keeps on their profile. It replaces the Posts
grid on the profile, and stays after the story itself expires.

- **On by default.** The share step has *Save to Moments*, switched on.
- **Never wider than the story.** A moment reaches only people who may see the
  story, and the share step offers only what the story allows: a public story
  can be kept for *Everyone*, *Contacts* or *Only me*; one for contacts, for
  *Contacts* or *Only me*; one for close friends or chosen people, for *Who
  sees the story* or *Only me*. The widest is picked at first.
- **Decided when it is opened**, so it also covers moments kept before this
  rule, and someone taken off the close-friends list loses the moments kept
  for it.
- **Not for anonymous stories**: a profile names its owner, so the server
  refuses it.
- **Where it shows**: on your profile, and on the chat info of a direct chat
  for the other person, as the audience allows. Someone who may see none of
  your moments sees no Moments section at all.
- **Removing**: from the story viewer, *Remove from Moments* takes it off the
  profile and keeps the story until it expires; *Delete* removes both.
- **Media** of a moment is kept on the server until the moment is removed;
  other uploads are swept after `MEDIA_TTL`.

```http
GET /api/stories/moments?author=<user id|me>&before=<RFC 3339>&limit=30
PUT /api/stories/:id/moment   {"visibility": "public" | "contacts" | "private" | ""}
```

`POST /api/stories` takes `moment_visibility` with the same values; empty or
absent means the story is not kept.

---

## 9. Music

A photo, video or text story can carry a song from the author's own device.
Voice stories cannot: they have a sound of their own.

- **Choosing**: *Music* in the dock asks where it comes from
  (`data/music-sources.ts`), and offers only what the phone's build can do:
  - *iPhone library*: the songs in the Music app whose file is on the phone,
    bought or synced from a computer (`modules/music-library`). What Apple
    Music streams is protected and is left out. The title is song and artist.
  - *Sound of a video*: any video of the gallery; only its sound is kept, as
    *Original sound*.
  - *Files*: the system file picker, audio files only. The title is the file
    name without its extension.
- **Limits and privacy**: up to 25 MB. An MP4 or M4A goes without its tags
  (`data/mp4-tags.ts`): a video's say where it was filmed, a bought song's who
  bought it.
- **The part that plays** is a window as long as the story: the video's length,
  or 15 s for a photo or text story (which then stays on screen for 15 s). The
  waveform slides under the window; what is in it when the finger lifts plays,
  on a loop.
- **In the composer** the song plays while the story is being made. A chip at
  the top shows it and reopens the editor, where it can be replaced or removed.
- **In the viewer** the song is a line of the header, under the author's name
  and the time; tapping it mutes the music, and the choice carries on to the next stories. Video stories
  stay silent as before, so nothing is mixed.
- **The file** is its own upload, sent next to the photo or video, never mixed
  into it. Whoever may see the story may download it, and a moment keeps it as
  it keeps the rest of its media. The server refuses a track that is not the
  author's own audio upload.

`POST /api/stories` takes `music_url` (one of the author's audio uploads),
`music_title` (up to 120 characters) and `music_start_ms`. A story with music
comes back with `"music": {"url", "title", "start_ms"}`; one without has no
`music` field.

---

## 10. API

```http
POST /api/stories/photo
Content-Type: multipart/form-data
{
  "photo": "file",
  "filter": "clarendon",
  "text": "optional caption"
}

POST /api/stories/video
{
  "video": "file",
  "duration": "video length"
}

POST /api/stories/music
{
  "media": "spotify_track_id"
}

GET /api/stories/public
GET /api/stories/contacts
```

---

## 11. Quick Actions

### Story Actions

| Action | How |
|--------|-----|
| Like | Double tap |
| Reply | Swipe up |
| Send | Share to chat |
| Save | Click bookmark |

### Creator Actions

| Action | How |
|--------|-----|
| Add | + button |
| Text | Aa button |
| Sticker | 😎 button |
| Filter | Swipe |
| Draw | ✏️ button |
