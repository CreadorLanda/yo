# 📱 React Native Mobile

## Stack
- Expo SDK 52
- TypeScript
- React Navigation 6
- Zustand/Jotai: State
- Tamagui: UI
- Reanimated 3: Animations

---

## What creators make

`data/creations/` holds what is installed, what each thing may do and whether it runs at all
([creators.md](creators.md)). Nothing of a creator is opened anywhere without going through
`examine` or `install` (`install.ts`), and nothing is asked of the person but through
`grants.ts`, which answers "may this do that, here, now".

- A build that goes to people needs `EXPO_PUBLIC_CREATION_KEYS`: the public keys of the
  server, in base64, separated by commas. Without it only our own games run. A development
  build without it asks the server that it is talking to.
- `modules/qr-scanner` reads a code with the camera, on the phone and with no service: Apple's
  own reader on an iPhone, and CameraX with ZXing core (Apache-2.0) on Android. In a browser,
  and always as a way out, the code is typed.
- What is opened from a computer, or by the team to be reviewed, lies over what is installed
  only in memory (`Installed.over`), keeps apart what it writes, and goes with its page.

## Filters

What a filter is, and what draws it, is in [creators.md](creators.md), section 9. In the app:

- `data/lens/wardrobe.ts` knows every filter of this phone: those made on it, ours
  (`data/lens/house.ts`) and those of the gallery. `ready(id)` makes one ready to be drawn.
- What somebody chose is a `Wear` (`data/lens/look.ts`): the filter, where its controls are, and a
  seed. It goes along with the photo or the video, and is written into the file once, as it is sent
  (`data/lens/bake.ts`). What the camera filmed has it already. When it cannot be written nothing is
  sent: a photo without the filter that was seen on it would be another photo.
- `components/lens/lens-strip.tsx` is the row of filters wherever there is one, `LensPhoto`, `LensStill`
  and `LensVideo` show what they do, and `LensCamera` is the only camera of the app.
- In a call or in a live the filter is in `data/lens/on-air.ts`, and `TrackLens` puts it on the camera
  beside the room, since both go on when their page is left.
- The first time in each version of the app, the module draws a small picture, on a screen and in a video,
  and looks at it before the camera is handed to it. Where that fails, the camera is the plain one, and
  filters go on photos only. Where it works but the card is slow, the plain camera is there until a filter
  is wanted (`data/lens/who-draws.ts`). With nothing worn, ours draws nothing on the way to the screen.
- What is being filmed has one owner, `Film.kt` and `ZwoLensFilm.mm`, which ends it once, whoever asks. It
  also ends it by itself, when the camera closes, the app leaves, the phone is nearly full or the file
  cannot be written. The camera is told either way, with the file if there is one, and never by silence.
- `data/lens/ledger.ts` is the book of who closed the app. Whatever gives the card a filter of somebody
  else writes it there first. New code that does goes through `tryOn` too.
- `app/filter/[id].tsx` makes one with a finger. `data/lens/develop.ts` has its sums twice, for the
  card and for the table that is kept, and a test holds the two together.
- In a browser there are filters on the camera, on photos and in lives, and none on videos.

## Calls

A call outlives its screen. `data/active-call.ts` is the call, `components/call/call-runner.tsx` runs it from the root layout (room, audio session, keep-alive, and the rules for no answer and everyone leaving), and the call screen and the green bar are two views of it. The screen reaches the room through `RoomContext.Provider`.

- Back or home leaves the call running. The bar returns to it and can end it.
- On an iPhone, leaving the app in a video call leaves whoever is seen in a small window over the others (`iosPIP` of `VideoTrack`, `data/call-window.ts`): one of the others, and of several whoever speaks. The game of a page is told to put its sound under that of a call (`components/web-games/frame.tsx`).
- Android keeps it alive with the foreground service in `modules/call-keepalive`, which needs the microphone permission first, so it is requested before the call starts. React Native stops every timer once the app is not in front, and LiveKit answers the server by timers: a headless task (`ZwoCall`) that is on for as long as the call keeps them going. The service also holds the processor and the Wi-Fi awake.
- On Android too, leaving the app in a video call leaves a small window (`setCallWindow`, `plugins/with-call-window.js`). There the whole app shrinks, and `components/call/call-window.tsx` covers it with the picture.
- On an iPhone, `modules/call-keepalive` says that a call is on (`zwo.call.on`), and the patched `expo-video` and `expo-audio` leave the audio session alone meanwhile.
- The camera turns off when the person leaves the call screen or the app, and comes back when they return. A camera they turned off stays off.
- On an outgoing video call the camera starts by itself while it rings (`data/ringing-preview.ts`), once, so the caller can get ready; the call screen draws it full size until the other person joins, then as the small picture. A refusal is explained and the call goes on as audio only. Leaving the room stops the track.
- WebRTC is only loaded once there is a call. Web keeps its own call screen.
- A call with three or more people, and any group call, uses `components/call/group-stage.tsx`: one tile each, a ring on whoever is speaking, and tap to focus. How tiles share the stage is in `data/call-grid.ts`. One-to-one calls keep their own layout.
- A video call can share the screen, from Android only (an iPhone needs a broadcast extension). While somebody else shares, `components/call/shared-screen.tsx` draws that screen alone, one-to-one or group, and no camera (`data/screen-share.ts`). Whoever shares keeps the usual view with the way to stop, and gets no small window on leaving the app, which the others would see over the screen.

### Call encryption

A one-to-one call is encrypted with a key both phones derive from the conversation's session (`data/crypto/call-key`), which the server never has. `components/call/call-room` makes the LiveKit `Room` with it. It has to be made there: `LiveKitRoom` has no property for encryption and ignores one without a word, so a key handed to it protects nothing.

Encrypting only works when both sides hold the same key, and one may not: its session is missing, it reinstalled, or it runs an older version. `data/call-encryption` watches for that. Each side sends proof of its key as a data message (topic `zwo.call-key`, a hash that gives nothing of the key away), and looks at whether the other side's tracks are encrypted. If anything does not match, both stop encrypting and both screens show "Call is not end-to-end encrypted". The browser follows the same rules. Group calls and lives have no key and are not encrypted.

To see what is really sent, ask LiveKit (`RoomService/ListParticipants`): each track says `encryption: GCM` or nothing.

A call and a live share one microphone. While this phone is in a call (`useInCall` in `data/incoming-call`), a live stops sending the microphone, the camera and the screen (`data/live-call`), and they stay off when the call ends: the person turns them back on.

### Lives

A live outlives its screen too. `data/active-live.ts` is the live, `components/live/live-runner.tsx` runs it from the root layout (joining, the room, heartbeats, what a call or a recording silences, a new token after losing the network), and `components/live/live-stage.tsx` and `components/live/mini-live.tsx` are two views of it.

- Back, the swipe and the arrow shrink it to a small window that can be dragged, over any screen. Tapping it returns. The X leaves, or asks first when it would end the live for everyone.
- One live at a time. Opening another leaves the one being watched; someone hosting has to end theirs first.
- `data/capture-hold.ts`: a screen that records or films says so with `useHoldCapture('microphone' | 'camera', active)`. The live lets go of it and takes it back afterwards. Use it in any new screen that records.
- `data/audio-mode.ts`: change the audio mode through `setAppAudioMode`, never through `expo-audio` directly. During a call or a live only a request to record goes through; anything else would cut the microphone on an iPhone.
- Colours come from `data/live-look.ts`, so a live follows the theme. See the [design system](design-system.md).

The browser keeps its own live screen, without the small window.

### A call that rings with the app closed (Android)

A ringing call cannot wait for JavaScript, which takes seconds to start with the app closed. So Android handles it natively, in `modules/incoming-call`:

- The server sends the call push **data-only** (no `notification` block), high priority, with a 45 s TTL and a collapse key per chat. With a notification block Android draws it itself and the app never sees it; without a TTL a call could be delivered hours late and send the person into an empty room. An online person also gets it, on Android devices only (`NativeOnly` job), because the app can be in the background with its socket still open; the phone ignores it when the app is on screen, where the websocket already rings.
- `CallMessagingService` sits in front of expo-notifications' `ExpoFirebaseMessagingService` (priority 1 against its -1). A `call.incoming` push becomes a `CallStyle` notification on its own channel `yo.call.incoming`: ringtone repeating until answered or the 45 s are up, full-screen over the lock screen (`IncomingCallActivity`, plain views, no React), Answer and Decline. Every other push goes to the Expo service as before. The notification text comes from the module's own resources (PT/EN, the phone's language), since native code has no access to the app's translations.
- When the caller gives up, a silent `call.ended` push reaches `yo.notifications.message` (`data/background-tasks`), which stops the ring.
- Answer opens `zwosocial://call/<chat>?mode=…&incoming=1`; the call screen then stops the ring (`cancelRing`). Decline starts `DeclineCallService`, which runs the headless JS task `ZwoDeclineCall`: the session is in secure storage, readable only from JS.
- From Android 14 the full-screen permission can be switched off by the person; `canUseFullScreenCallScreen()` tells, and the call is then a heads-up notification with the same buttons. Google Play grants it by default to apps whose core purpose is calls and asks for a declaration in the Play Console.
- A debug build can be rung from `adb` without a push: `adb shell am broadcast -n app.yo.messenger/expo.modules.incomingcall.DebugRingReceiver --es chat_id c1 --es caller_name Ana --es mode voice`.

`expo-notifications` is in `expo.autolinking.android.buildFromSource` in `package.json`: from SDK 54 it ships as a precompiled AAR, which is not a Gradle project, and the module needs `project(':expo-notifications')` to extend its service.

### A call that rings with the app closed (iPhone)

An iPhone is rung through CallKit with a VoIP push (#402), in `modules/voip-calls` (Swift, iOS only):

- **Token.** `PKPushRegistry` gives a PushKit token. The app sends it to `PUT /notifications/voip-token` after registering the push token, or without one when notifications were refused, which CallKit does not mind (the server keeps it on the device row, as `voip_token`). It is not the token Expo uses and not interchangeable with it.
- **Push.** For a ringing call the server sends, straight to APNs (HTTP/2, the same `.p8` key as any push, topic `<bundle>.voip`, `apns-push-type: voip`, priority 10, kept by Apple for 10 seconds, enough to change networks and too short to ring much after the caller gave up), to every iPhone with a PushKit token. An iPhone rung this way gets no banner for the same call, and the websocket event carries `voip: "1"`, so the app does not ring itself a second time. When CallKit cannot be rung, the call is a banner with sound, and an open app rings by itself from that push (`ringFromPush`).
- **CallKit.** `VoipCallCenter` is created when the process starts (an app-delegate subscriber), because a VoIP push that wakes a killed app arrives before any JavaScript. Every push **must** report a call to CallKit inside the delivery, or iOS kills the app and, after a few, stops delivering them. A "call ended" push (sent when the caller gives up) ends the ringing call; if none is ringing it reports one and ends it at once.
- **Answer, decline, hang up.** Answering is reported to JavaScript, which joins the call at once (`data/voip-calls`) and opens `/call/<chat>?mode=…&incoming=1` when the app is at the chat list. Declining a ring tells the server (`declineCall`). Hanging up an answered call on the system's screen leaves it (`hangup`). Events that happen before JavaScript listens wait in the native module (`takePendingEvents`). A ring that nobody ends stops by itself after 60 s, longer than the caller's 45 s so that the "call ended" push finds it still there.
- **Audio.** The system turns the audio of a CallKit call on and off (`didActivate`, `didDeactivate`), and WebRTC is told both through `RTCAudioSession` (`audio_on`, `audio_off`).
- **Locked phone.** Most of the app's keychain can be read only while the phone is unlocked. Three things a call needs are readable after the first unlock instead: the session (`SESSION_STORAGE`; older ones are moved on the first start), and the media keys of the 50 most recent direct chats (`data/crypto/call-key-store`), which open that chat's calls and not its messages. Only the call's own requests go out while locked (`whileLocked`). When a call starts the app on a locked phone, `RootLayout` mounts the call alone and the app itself after the unlock: started earlier it would read "signed out" and "no app lock".
- **Ending.** When the call ends or fails to connect, CallKit is told (`endCall`), with or without its screen open.
- **Server config.** `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_KEY_FILE` (or `APNS_KEY_P8`), `APNS_BUNDLE_ID`, and `APNS_SANDBOX=1` only for builds signed for development. A token Apple calls dead (`BadDeviceToken`, `Unregistered`, 410) is forgotten; any other failure keeps it.

Checked on an iPhone with build 23 (23 December 2026), also with the phone locked: ringing, answering, voice and hanging up. Declining is still to be checked. To repeat on an iPhone: open the app once with the chat list loaded, kill it, lock the phone, call it from another account; answer from the lock screen (audio both ways), hang up there (the caller sees it end), decline (the call log says declined), let it ring out (it stops and does not ring again), hang up from the caller before answering (the ring stops), then unlock and open the app (still signed in, app lock still on).

### A notification tapped with the app closed

The tap that starts the app happens before JavaScript listens and is not sent again, so `listenForNotificationReplies` asks for it (`getLastNotificationResponse`). What it opens waits for the chat list (`data/app-entered`), because landing there closes any screen opened earlier. A message opens its chat. On an iPhone, Reply and Mark as read with the app closed are not guaranteed: iOS may stop the app before they are handled, and then they are handled the next time it opens, or not at all if iOS closed it.

### The entry file and tasks with no screen

`package.json` `main` is `index.js`, which imports `data/background-tasks` before `expo-router/entry`. `TaskManager.defineTask` and `AppRegistry.registerHeadlessTask` only work in the global scope of the bundle: when Android starts the app for a push there is no component to run an effect. The message task used to be defined in the root layout's effect, so a message that arrived while the app was closed found no handler and showed nothing.

### Reloading the dev client with LiveKit

`@livekit/react-native` keeps its native audio state in a singleton that `LiveKitReactNative.setup(this)` creates, and its docs ask for that call in `Application.onCreate`. `plugins/with-livekit-setup.js` adds it when `android/` is generated, so it is part of every prebuild.

Without it a call still ran, but the first Fast Refresh or Reload in the dev client tore the React context down, the module's `invalidate` rebuilt the audio device module, and the app died with `IllegalStateException: audioRecordSamplesDispatcher is not initialized` (#299). It was not only a dev nuisance: any teardown of the React context hit it.

The fix is in the native code, so it needs a new build: `bunx expo prebuild --clean` and a fresh dev client (or `eas build`). An old dev client keeps crashing on reload until it is rebuilt; tapping Reload recovers it.

Heads up: `setup` moves call audio onto LiveKit's audio device module, which affects every call. Verify on a real call (both directions, speaker and earpiece, background) on a dev build before shipping.

What `setup` also does, to check on a dev build before release: it swaps the video encoder/decoder factories (simulcast), turns on `enableMediaProjectionService`, and creates the audio device module on every process start, including FCM wakes with no call.

## Receiving from other apps

*Send to… › ZwoSocial* opens `/share`, the *Forward* list as a screen (`components/chat/forward-picker`, `screen`).

- **Android.** `app.json` declares `SEND` and `SEND_MULTIPLE` for any type, and `modules/shared-files` (Kotlin) copies what arrives into `cache/shared-in`, because the addresses the other app hands over stop working after a while. Only addresses another app provides are read: a path, or an address of ours, could name a private file of this app. With the app already open, the screen appears at once and says it is still receiving.
- **iPhone.** There is no share extension, so ZwoSocial is not in the row of app icons. It is offered as *Open in* or *Copy to ZwoSocial* for a file (`CFBundleDocumentTypes`), and the file arrives as a `file://` address in `app/+native-intent.tsx`. Files that arrive within three seconds are one share. A `.wastickers` pack still goes to the stickers. Several photos at once from Photos need the extension, and the extension needs an App Group, which this project does not have (`__tests__/app-config.test.ts`).
- **The store.** `data/incoming-share` holds what waits. It is the only one that takes what arrives: an exported WhatsApp conversation is handed to `data/incoming-imports` and opens `/whatsapp-import`. The screen is a route, so whatever stands in front of the app (sign-in, app lock) stands in front of it too. What an earlier run left in `cache/shared-in` is deleted when the app starts.
- **Sending.** `data/share-prepare` makes each file ready the way the chat's own menu does, a photo without the place it was taken. `data/share-send` puts it in the outbox of each chat, and `data/shared-upload` makes one upload serve them all: the same encrypted file, with its key sealed for each chat.

This changes native code: it needs a new build and does not go by OTA.
