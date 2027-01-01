import { DarkTheme, DefaultTheme, ThemeProvider, type Theme } from '@react-navigation/native';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CallWindowHost } from '@/components/call/call-window-host';
import { CallHost } from '@/components/call/call-host';
import { LiveHost } from '@/components/live/live-host';
import { OngoingCallBar } from '@/components/call/ongoing-call-bar';
import { AppToast } from '@/components/ui/app-toast';
import { InAppMessageBanner } from '@/components/ui/in-app-message-banner';
import { MiniChatHost } from '@/components/chat/mini-chat';
import { overRoute, storyRoute } from '@/components/motion/zoom-route';
import { TAP_AWAY } from '@/components/ui/keyboard-away';
import { BelowOfflineBanner, OfflineBanner } from '@/components/ui/offline-banner';
import { refreshBackupIfDue } from '@/data/key-backup-store';
import { IntroHost } from '@/components/intro/intro-host';
import { BadgeSheetHost } from '@/components/ui/badge-sheet-host';
import { RivalSheet } from '@/components/play/rival-sheet';
import { DialogHost } from '@/components/ui/dialog-host';
import { IncomingCallHost } from '@/components/ui/incoming-call';
import { LiveInviteHost } from '@/components/ui/live-invite';
import { ModsHost } from '@/components/mods/mods-host';
import { PlayNoticeHost } from '@/components/play/play-notice';
import { CreationsHost } from '@/components/creations/creations-host';
import { AppLockGate } from '@/components/ui/app-lock-gate';
import { TermsGate } from '@/components/terms/terms-gate';
import { ExitsEnd } from '@/components/ui/exits-end';
import { ScreenPrivacy } from '@/components/ui/screen-privacy';
import { AnimatedSplash } from '@/components/ui/splash';
import {
  listenForForegroundMessages,
  listenForNotificationReplies,
  registerBackgroundMessageHandler,
  registerNotificationActions,
} from '@/data/push';
import { bootstrapAppLock, noteBackgrounded, noteForegrounded } from '@/data/app-lock';
import * as Linking from 'expo-linking';
import { endCall } from '@/data/active-call';
import { bootstrapAuth, dropEndedSession, getCurrentUser } from '@/data/auth-store';
import { whenAppEntered } from '@/data/app-entered';
import { appAlert } from '@/data/dialog-store';
import { onSessionEnded } from '@/data/session-ended';
import { useStartedUnlocked } from '@/data/phone-lock';
import { officialLinkRoute, routeForUrl } from '@/data/official-link-route';
import { installCallTeardownGuard } from '@/data/call-teardown';
import { ensureKeysPublished } from '@/data/crypto';
import { runImports, syncImports } from '@/data/imports-store';
import { startReceivingShares } from '@/data/incoming-share';
import { resumeLiveShares } from '@/data/live-location';
import { setRingCanceller, setVoipEnder } from '@/data/incoming-call';
import { enterApp, enterSignup, leaveToOnboarding } from '@/data/navigation';
import { cancelIncomingCallRing, ensureIncomingCallChannel } from '@/modules/incoming-call';
import { dismissVoipRinging, endVoipCall } from '@/modules/voip-calls';
import { ensureEventAnswersRunning } from '@/data/event-rsvp';
import { ensureOutboxRunning } from '@/data/outbox';
import { registerPushWithServer } from '@/data/push';
import { resumePublishing } from '@/data/publish-resume';
import { signupLeft } from '@/data/signup';
import { bootstrapTerms, recordTerms } from '@/data/terms-store';
import { bootstrapThemes } from '@/data/theme-store';
import { setOfficialLinkHandler, warmUpBrowser } from '@/data/browser';
import { useTermsGate } from '@/hooks/use-terms-gate';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

// Our own links tapped inside the app (a profile, a group invite) open their
// screen instead of a browser (#565).
setOfficialLinkHandler((link) => {
  const route = officialLinkRoute(link);
  if (!route) return false;
  router.push(route as never);
  return true;
});

// The chat list is the anchor, not the welcome screen: a screen opened on its
// own (a deep link, a cold start from a notification) gets the chat list
// beneath it, so back goes there, and back on the chat list itself leaves the
// app. The welcome screen as the anchor sat under a signed-in user's chat list
// (#300). Signed-out users are sent to onboarding explicitly once boot resolves.
export const unstable_settings = {
  anchor: '(tabs)',
};

/**
 * A call can start the app on a locked iPhone, where the session, the theme and
 * the app lock cannot be read. The app waits for the unlock: going ahead would
 * show a signed-in person the welcome screen and leave their app lock off for
 * as long as the app ran. The call does not wait. It has no screen of its own,
 * so it sits beside the app, where the app appearing does not interrupt it.
 */
export default function RootLayout() {
  const unlocked = useStartedUnlocked();
  return (
    <>
      {unlocked ? <App /> : null}
      <CallHost />
    </>
  );
}

function App() {
  const { colors: palette, isDark } = useTheme();
  // Nothing in the app is reached before the terms are accepted.
  const terms = useTermsGate();
  // Restore the persisted session before the first navigation. We always
  // render the Stack (so the navigator is mounted and router.replace works),
  // but cover it with a splash backstop until boot resolves — this hides the
  // brief onboarding flash that returning users would otherwise see.
  const [booted, setBooted] = useState(false);
  const [splashGone, setSplashGone] = useState(false);

  // The reply box on a message notification, and the handler behind it.
  // Registered once for the life of the app, not per screen: a notification
  // can be answered while no screen is mounted at all.
  useEffect(() => {
    void registerNotificationActions();
    // Message pushes arrive with no text: the server cannot read an encrypted
    // message, so the notification is built here, after decrypting.
    registerBackgroundMessageHandler();
    // Android rings an incoming call natively. The channel is created now, so
    // the first call already rings as a call, and the store can silence it.
    ensureIncomingCallChannel();
    setRingCanceller((chatId) => {
      cancelIncomingCallRing(chatId);
      // On an iPhone: stop the system call screen if it is still ringing.
      dismissVoipRinging(chatId);
    });
    setVoipEnder(endVoipCall);
    const stopReplies = listenForNotificationReplies();
    const stopForeground = listenForForegroundMessages();
    return () => {
      stopReplies();
      stopForeground();
    };
  }, []);

  // The first link someone taps should open at once, not after the browser
  // process starts (#348).
  useEffect(() => warmUpBrowser(), []);

  // LiveKit can reject a renegotiation racing room teardown inside its own
  // async handlers; swallow only that noise, leave real rejections alone (#304).
  useEffect(() => installCallTeardownGuard(), []);

  // Something shared from another app: it opens on top of the chat list, once
  // there is one. With nobody signed in it is dropped with whatever else waited.
  useEffect(
    () =>
      startReceivingShares(
        () => void whenAppEntered(() => router.navigate('/share')),
        () => appAlert(t('share_in.nothing_title'), t('share_in.nothing_body')),
        () => void whenAppEntered(() => router.push('/whatsapp-import')),
      ),
    [],
  );

  useEffect(() => {
    let mounted = true;
    // The stored theme decides what every screen below is painted with, so it
    // is restored alongside the session rather than after it. Read late, the
    // first frame is drawn in the default palette and then visibly flips to
    // the one the person actually chose. It never rejects — a theme that
    // cannot be read falls back to the default inside the store.
    Promise.all([bootstrapAuth().then(async (user) => ({ user, left: user && (await signupLeft(user)) })), bootstrapThemes(), bootstrapAppLock(), bootstrapTerms()])
      .then(([{ user, left }]) => {
        if (!mounted) return;
        // The galleries of a dev build need no session, and are opened by address.
        if (__DEV__ && Platform.OS === 'web' && window.location.pathname.startsWith('/dev/')) return;
        // Asked again: the session may have ended while the rest was loading.
        if (user && getCurrentUser()) {
          // In a browser the address is where the person was, and the chat list
          // is already under it. Going back there would close the screen, and
          // closing a game table gives up the seat.
          const atTable = Platform.OS === 'web' && window.location.pathname.startsWith('/play');
          // Through the helper, not router.replace: a cold start from a deep link
          // or a notification already has that screen in the stack.
          // A sign-up that was left halfway goes on where it was (#813).
          if (left) enterSignup(left);
          else if (!atTable) enterApp();
          // A cold start from a shared profile or invite link: enterApp()
          // above would otherwise swallow it.
          void Linking.getInitialURL().then((url) => {
            const route = routeForUrl(url);
            if (mounted && route) whenAppEntered(() => router.push(route as never));
          }).catch(() => {});
          // Register Expo/FCM token once a session is restored.
          registerPushWithServer().catch(() => {});
          // Generate / publish Signal-style pre-key material for E2EE.
          ensureKeysPublished().catch(() => {});
          // The terms accepted on this phone, if the account does not have them yet.
          void recordTerms(user.id);
          // Resume any message queued offline before the app was closed,
          // and again on every foreground — not just on reopening the one
          // chat that queued it.
          ensureOutboxRunning();
          // The same for an answer to a group event (#336).
          ensureEventAnswersRunning();
          // A share that was running when the app was closed carries on, if it still may.
          void resumeLiveShares();
          // What was imported on another phone, and what is still to be sent.
          void syncImports();
          void resumePublishing().catch(() => {});
        } else {
          // Send signed-out users to onboarding explicitly rather than
          // relying on the anchor to resolve "/". A standalone build opens
          // with no deep link, and an unresolved root renders nothing —
          // which, under the splash backstop, is an indistinguishable
          // blank screen. Through the helper: a cold start from a link leaves
          // [(tabs), link] in the stack, and back from onboarding must not reach
          // the chat list without a session.
          leaveToOnboarding();
        }
      })
      .catch(() => {
        // A rejected bootstrap (unreadable keychain, for instance) must not
        // strand the app: without this the backstop below never lifts and
        // the user stares at a blank screen forever. Treat it as signed out.
        if (mounted) leaveToOnboarding();
      })
      .finally(() => {
        if (mounted) setBooted(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // The server ended the session (signed out from another phone, or expired).
  // Said out loud and back to sign-in, instead of an app where nothing loads.
  useEffect(
    () =>
      onSessionEnded(() => {
        endCall();
        void dropEndedSession().then(() => {
          leaveToOnboarding();
          // Not at the door, where the large button makes a new account.
          router.push('/auth/phone');
          appAlert(t('auth.session_ended_title'), t('auth.session_ended_body'));
        });
      }),
    [],
  );

  // The lock's clock. `inactive` counts as leaving: on iOS it is the state
  // the app passes through on the way out, and treating only `background` as
  // "gone" means a fast app switch never starts the timer at all.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        noteForegrounded();
        // Keep the PIN key backup current; does nothing when it is fresh.
        void refreshBackupIfDue();
        void runImports();
      } else noteBackgrounded();
    });
    return () => sub.remove();
  }, []);

  // Bind the navigation theme to the app palette so every scene's container is
  // an opaque app colour. The default RN themes paint scenes white/black, which
  // is exactly the flash that shows between screens during a transition.
  // Marketplace packs flow through useTheme so transitions stay on-pack.
  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme: Theme = {
    ...base,
    colors: {
      ...base.colors,
      background: palette.background,
      card: palette.surface,
      border: palette.border,
      text: palette.text,
      primary: palette.primary,
    },
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <KeyboardProvider>
      <ThemeProvider value={navTheme}>
        {/* Opaque app-coloured backstop behind every native screen — if a
            transition ever exposes a gap, this shows, never the white window. */}
        <View style={{ flex: 1, backgroundColor: palette.background }} {...TAP_AWAY}>
          {/* Above the call bar and, like it, in the flow, so neither covers a header. */}
          <OfflineBanner />
          <BelowOfflineBanner>
            <OngoingCallBar />
          </BelowOfflineBanner>
          {/* Its own provider so the insets are measured from below the bar:
              screens would otherwise add the status bar a second time. */}
          <SafeAreaProvider style={{ flex: 1 }} aria-hidden={terms}>
          <Stack
            screenOptions={{
              contentStyle: { backgroundColor: palette.background },
              // Slides keep both screens adjacent and opaque, so neither push
              // nor pop ever reveals the window. Fades would expose it. This
              // one moves the screen behind a third of the way, as an iPhone
              // does by itself: there it is the system's own.
              animation: 'ios_from_right',
            }}
          >
            <Stack.Screen name="onboarding" options={{ headerShown: false }} />
            <Stack.Screen name="auth" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="chat-info/[id]" options={{ headerShown: false }} />
            {/* The invite screen has its own Not now button (#565). */}
            <Stack.Screen name="i/[code]" options={{ headerShown: false }} />
            {/* Unregistered, it got the default header: the raw route name over the photo. */}
            <Stack.Screen
              name="profile-photo/[username]"
              options={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: '#050609' } }}
            />
            <Stack.Screen
              name="report/[id]"
              options={{ ...overRoute(Platform.OS), animation: 'slide_from_bottom' }}
            />
            <Stack.Screen name="channel/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="channel-info/[id]" options={{ headerShown: false }} />
            <Stack.Screen
              name="channel/create"
              options={{
                ...overRoute(Platform.OS),
                animation: 'slide_from_bottom',
              }}
            />
            <Stack.Screen name="channel/settings/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="search" options={{ ...overRoute(Platform.OS) }} />
            <Stack.Screen name="profile" options={{ headerShown: false }} />
            <Stack.Screen name="u/[username]" options={{ headerShown: false }} />
            <Stack.Screen name="channel-link/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="bot-link/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="live-link/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="settings" options={{ headerShown: false }} />
            <Stack.Screen name="terms" options={{ headerShown: false }} />
            <Stack.Screen name="guide" options={{ headerShown: false }} />
            <Stack.Screen name="notify-only" options={{ headerShown: false }} />
            {/* Each draws its own header with a back button. Unregistered, they
                also got the default one: "(tabs)" and the raw route name, and
                two back arrows (#653). */}
            <Stack.Screen name="story-collabs" options={{ headerShown: false }} />
            <Stack.Screen name="account-pin" options={{ headerShown: false }} />
            <Stack.Screen name="change-phone" options={{ headerShown: false }} />
            <Stack.Screen name="key-backup" options={{ headerShown: false }} />
            <Stack.Screen name="whatsapp-import/index" options={{ headerShown: false }} />
            <Stack.Screen name="whatsapp-import/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="sessions" options={{ headerShown: false }} />
            <Stack.Screen name="blocked" options={{ headerShown: false }} />
            <Stack.Screen name="share" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
            <Stack.Screen name="stickers/index" options={{ headerShown: false }} />
            <Stack.Screen name="winks/new" options={{ headerShown: false }} />
            <Stack.Screen name="calls" options={{ headerShown: false }} />
            <Stack.Screen name="archived" options={{ headerShown: false }} />
            <Stack.Screen name="anon/index" options={{ headerShown: false }} />
            <Stack.Screen name="anon/new" options={{ headerShown: false }} />
            <Stack.Screen name="anon/join" options={{ headerShown: false }} />
            <Stack.Screen name="anon/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="a/[token]" options={{ headerShown: false }} />
            <Stack.Screen name="chat-media/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="channel-members/[id]" options={{ headerShown: false }} />
            <Stack.Screen
              name="group/create"
              options={{
                ...overRoute(Platform.OS),
                animation: 'slide_from_bottom',
              }}
            />
            <Stack.Screen
              name="story/[id]"
              options={({ route }) => storyRoute(Platform.OS, (route.params as { zoom?: string } | undefined)?.zoom)}
            />
            <Stack.Screen
              name="camera"
              options={{
                ...overRoute(Platform.OS, true),
                animation: 'slide_from_bottom',
                contentStyle: { backgroundColor: '#050609' },
              }}
            />
            <Stack.Screen
              name="post/[id]"
              options={{
                headerShown: false,
                contentStyle: { backgroundColor: '#050609' },
              }}
            />
            <Stack.Screen
              name="call/[id]"
              options={{
                ...overRoute(Platform.OS, true),
                contentStyle: { backgroundColor: '#050609' },
              }}
            />
            {/* Live screens render their own top area + close control (#286). */}
            <Stack.Screen name="play/index" options={{ headerShown: false }} />
            <Stack.Screen name="play/ranking" options={{ headerShown: false }} />
            {/* A piece is carried with the finger, also from the edge. */}
            <Stack.Screen name="play/helio" options={{ headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="play/match" options={{ headerShown: false, animation: 'fade' }} />
            {/* No swipe back: leaving a game is losing it, so it is asked. */}
            <Stack.Screen name="play/[id]" options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="live/setup" options={{ headerShown: false }} />
            <Stack.Screen name="live/[id]" options={{ headerShown: false }} />
            {/* No back swipe: aiming drags the ball from edge to edge. */}
            <Stack.Screen
              name="games/bowling"
              options={{ headerShown: false, gestureEnabled: false }}
            />
            {/* It grows out of its card in the chat, over it. */}
            <Stack.Screen
              name="games/web/[id]"
              options={({ route }) => ({ ...storyRoute(Platform.OS, (route.params as { zoom?: string } | undefined)?.zoom), gestureEnabled: false })}
            />
            {/* It turns with a finger from side to side, so there is no back swipe. */}
            <Stack.Screen name="character" options={{ ...overRoute(Platform.OS, true), gestureEnabled: false, animation: 'slide_from_bottom' }} />
            <Stack.Screen name="gallery/index" options={{ headerShown: false }} />
            {/* It grows out of its picture, over the list it was in. */}
            <Stack.Screen
              name="gallery/[id]"
              options={({ route }) => ({ ...storyRoute(Platform.OS, (route.params as { zoom?: string } | undefined)?.zoom), gestureEnabled: false })}
            />
            <Stack.Screen name="gallery/by/[handle]" options={{ headerShown: false }} />
            <Stack.Screen name="gallery/report/[id]" options={{ ...overRoute(Platform.OS), animation: 'slide_from_bottom' }} />
            <Stack.Screen name="gallery/mine/index" options={{ headerShown: false }} />
            <Stack.Screen name="gallery/mine/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="developer/index" options={{ headerShown: false }} />
            <Stack.Screen name="developer/join" options={{ headerShown: false }} />
            <Stack.Screen name="developer/login/[code]" options={{ headerShown: false }} />
            <Stack.Screen name="developer/computers" options={{ headerShown: false }} />
            <Stack.Screen name="developer/me" options={{ headerShown: false }} />
            <Stack.Screen name="developer/scan" options={{ ...overRoute(Platform.OS), animation: 'slide_from_bottom' }} />
            {/* A game has the whole screen, and its own way out. */}
            <Stack.Screen name="developer/preview/[session]" options={{ headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="developer/made/[id]/index" options={{ headerShown: false }} />
            <Stack.Screen name="developer/made/[id]/version" options={{ headerShown: false }} />
            <Stack.Screen name="developer/made/[id]/testers" options={{ headerShown: false }} />
            <Stack.Screen name="developer/made/[id]/errors" options={{ headerShown: false }} />
            <Stack.Screen name="developer/made/[id]/comments" options={{ headerShown: false }} />
            <Stack.Screen name="developer/review/index" options={{ headerShown: false }} />
            <Stack.Screen name="developer/review/[build]" options={{ headerShown: false }} />
            <Stack.Screen name="developer/review/run/[build]" options={{ headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="developer/review/reports" options={{ headerShown: false }} />
            <Stack.Screen name="developer/review/creators" options={{ headerShown: false }} />
            <Stack.Screen name="developer/review/guests" options={{ headerShown: false }} />
            <Stack.Screen name="developer/review/answers" options={{ headerShown: false }} />
            <Stack.Screen name="developer/answer" options={{ headerShown: false }} />
            <Stack.Screen name="testing/index" options={{ headerShown: false }} />
            <Stack.Screen name="testing/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="testing/invite/[code]" options={{ headerShown: false }} />
            <Stack.Screen name="testing/comment/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="mods/page" options={{ headerShown: false }} />
            <Stack.Screen name="themes/publish" options={{ headerShown: false }} />
            <Stack.Screen name="filter/publish" options={{ headerShown: false }} />
            <Stack.Screen name="filter/[id]" options={{ headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="themes/index" options={{ headerShown: false }} />
            <Stack.Screen name="bots/index" options={{ headerShown: false }} />
            <Stack.Screen name="bots/create" options={{ headerShown: false }} />
            <Stack.Screen name="bots/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="bots/add" options={{ headerShown: false }} />
            <Stack.Screen name="bots/audit" options={{ headerShown: false }} />
            <Stack.Screen name="bots/directory" options={{ headerShown: false }} />
            <Stack.Screen name="bots/verify" options={{ headerShown: false }} />
            <Stack.Screen name="calendar-link" options={{ headerShown: false }} />
            <Stack.Screen name="inbox/index" options={{ headerShown: false }} />
            <Stack.Screen name="inbox/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="notification-choices" options={{ headerShown: false }} />
            <Stack.Screen name="connections/index" options={{ headerShown: false }} />
            <Stack.Screen name="connections/[app]" options={{ headerShown: false }} />
            <Stack.Screen name="connections/callback" options={{ headerShown: false }} />
            <Stack.Screen name="dev/bot-components" options={{ headerShown: false }} />
            <Stack.Screen name="dev/games" options={{ headerShown: false }} />
            <Stack.Screen
              name="themes/create"
              options={{
                ...overRoute(Platform.OS),
                animation: 'slide_from_bottom',
              }}
            />
            <Stack.Screen name="group/settings" options={{ headerShown: false }} />
          </Stack>
          </SafeAreaProvider>
          {/* A live goes on in a small window over the rest of the app. Under the
              lock and the splash, which cover everything. */}
          <LiveHost />
          {/* Under the lock, which opens first, and under the splash. */}
          {terms ? <TermsGate /> : null}
          {Platform.OS === 'web' ? null : <ExitsEnd />}
          {/*
            Covers the app until boot resolves, and says so while it does.
            `booted` starts the exit; `splashGone` removes the cover once the
            exit has actually finished, so the two are not the same flag —
            unmounting on `booted` alone would cut the animation off at the
            first frame.
          */}
          {!splashGone ? (
            <AnimatedSplash done={booted} onDone={() => setSplashGone(true)} />
          ) : null}
          {/*
            Above the navigator and above the splash: a locked app must not
            show a frame of itself, and the switcher preview must not either.
          */}
          <AppLockGate />
          <ScreenPrivacy />
          {/* Global toast for background story publish, etc. */}
          <AppToast />
          {/* A message from another chat while the app is open, and the mini
              chat it opens over the current screen (#656). */}
          {terms ? null : (
            <>
              <InAppMessageBanner />
              <MiniChatHost />
            </>
          )}
          {/* One dialog host for the whole app — see data/dialog-store. */}
          <DialogHost />
          {/* Against whom, at a game for two. */}
          <RivalSheet />
          {/* What a verification badge means, from a tap on any badge. */}
          <BadgeSheetHost />
          {/* The welcome, and what is new. */}
          <IntroHost />
          {/*
            The ringing screen. Mounted here for the same reason as the dialog
            host: a call arrives while whatever screen happens to be on top.
          */}
          <IncomingCallHost />
          {terms ? null : (
            <>
              <LiveInviteHost />
              <PlayNoticeHost />
              {/* What creations ask of the person, and a theme that is being tried on. */}
              <CreationsHost />
              <ModsHost />
            </>
          )}
          <CallWindowHost />
        </View>
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </ThemeProvider>
    </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
