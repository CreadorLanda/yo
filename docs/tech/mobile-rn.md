# 📱 React Native Mobile

## Stack
- Expo SDK 52
- TypeScript
- React Navigation 6
- Zustand/Jotai: State
- Tamagui: UI
- Reanimated 3: Animations

---

## Calls

A call outlives its screen. `data/active-call.ts` is the call, `components/call/call-runner.tsx` runs it from the root layout (room, audio session, keep-alive, and the rules for no answer and everyone leaving), and the call screen and the green bar are two views of it. The screen reaches the room through `RoomContext.Provider`.

- Back or home leaves the call running. The bar returns to it and can end it.
- Android keeps it alive with the foreground service in `modules/call-keepalive`, which needs the microphone permission first, so it is requested before the call starts.
- The camera turns off when the person leaves the call screen or the app, and comes back when they return. A camera they turned off stays off.
- On an outgoing video call the camera starts by itself while it rings (`data/ringing-preview.ts`), once, so the caller can get ready; the call screen draws it full size until the other person joins, then as the small picture. A refusal is explained and the call goes on as audio only. Leaving the room stops the track.
- WebRTC is only loaded once there is a call. Web keeps its own call screen.
- A call with three or more people, and any group call, uses `components/call/group-stage.tsx`: one tile each, a ring on whoever is speaking, and tap to focus. How tiles share the stage is in `data/call-grid.ts`. One-to-one calls keep their own layout.

### A call that rings with the app closed (Android)

A ringing call cannot wait for JavaScript, which takes seconds to start with the app closed. So Android handles it natively, in `modules/incoming-call`:

- The server sends the call push **data-only** (no `notification` block), high priority, with a 45 s TTL and a collapse key per chat. With a notification block Android draws it itself and the app never sees it; without a TTL a call could be delivered hours late and send the person into an empty room. An online person also gets it, on Android devices only (`NativeOnly` job), because the app can be in the background with its socket still open; the phone ignores it when the app is on screen, where the websocket already rings.
- `CallMessagingService` sits in front of expo-notifications' `ExpoFirebaseMessagingService` (priority 1 against its -1). A `call.incoming` push becomes a `CallStyle` notification on its own channel `yo.call.incoming`: ringtone repeating until answered or the 45 s are up, full-screen over the lock screen (`IncomingCallActivity`, plain views, no React), Answer and Decline. Every other push goes to the Expo service as before. The notification text comes from the module's own resources (PT/EN, the phone's language), since native code has no access to the app's translations.
- Answer opens `zwosocial://call/<chat>?mode=…&incoming=1`; the call screen then stops the ring (`cancelRing`). Decline starts `DeclineCallService`, which runs the headless JS task `ZwoDeclineCall`: the session is in secure storage, readable only from JS.
- From Android 14 the full-screen permission can be switched off by the person; `canUseFullScreenCallScreen()` tells, and the call is then a heads-up notification with the same buttons. Google Play grants it by default to apps whose core purpose is calls and asks for a declaration in the Play Console.
- A debug build can be rung from `adb` without a push: `adb shell am broadcast -n app.yo.messenger/expo.modules.incomingcall.DebugRingReceiver --es chat_id c1 --es caller_name Ana --es mode voice`.

`expo-notifications` is in `expo.autolinking.android.buildFromSource` in `package.json`: from SDK 54 it ships as a precompiled AAR, which is not a Gradle project, and the module needs `project(':expo-notifications')` to extend its service.

iOS goes through Expo and shows a normal notification (with the same 45 s TTL); CallKit and PushKit are a separate piece of work.

### The entry file and tasks with no screen

`package.json` `main` is `index.js`, which imports `data/background-tasks` before `expo-router/entry`. `TaskManager.defineTask` and `AppRegistry.registerHeadlessTask` only work in the global scope of the bundle: when Android starts the app for a push there is no component to run an effect. The message task used to be defined in the root layout's effect, so a message that arrived while the app was closed found no handler and showed nothing.

### Reloading the dev client with LiveKit

`@livekit/react-native` keeps its native audio state in a singleton that `LiveKitReactNative.setup(this)` creates, and its docs ask for that call in `Application.onCreate`. `plugins/with-livekit-setup.js` adds it when `android/` is generated, so it is part of every prebuild.

Without it a call still ran, but the first Fast Refresh or Reload in the dev client tore the React context down, the module's `invalidate` rebuilt the audio device module, and the app died with `IllegalStateException: audioRecordSamplesDispatcher is not initialized` (#299). It was not only a dev nuisance: any teardown of the React context hit it.

The fix is in the native code, so it needs a new build: `bunx expo prebuild --clean` and a fresh dev client (or `eas build`). An old dev client keeps crashing on reload until it is rebuilt; tapping Reload recovers it.

Heads up: `setup` moves call audio onto LiveKit's audio device module, which affects every call. Verify on a real call (both directions, speaker and earpiece, background) on a dev build before shipping.

What `setup` also does, to check on a dev build before release: it swaps the video encoder/decoder factories (simulcast), turns on `enableMediaProjectionService`, and creates the audio device module on every process start, including FCM wakes with no call.
