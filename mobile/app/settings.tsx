import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { askDevMode } from '@/components/creations/dev-switch';
import { Avatar } from '@/components/ui/avatar';
import { badgeKind, VerificationBadge } from '@/components/ui/verification-badge';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { appAlert, appPrompt, type DialogButton } from '@/data/dialog-store';
import { Tips, tipSpot } from '@/components/guide/tips';
import { guideUsed } from '@/data/guide-store';
import { openIntro } from '@/data/intro-store';
import {
  authEmailRemove,
  authEmailRequest,
  authEmailVerify,
  authPinStatus,
} from '@/data/api/auth';
import { useDevMode } from '@/data/creations/dev-mode';
import { useGalleryDoor } from '@/data/creations/gallery';
import { useAllInstalled } from '@/data/creations/installed';
import { moreOf } from '@/data/creations/updates';
import { formatPinSetAt } from '@/data/pin-pad-policy';
import { ApiError } from '@/data/api/client';
import {
  activateGhostMode,
  deactivateGhostMode,
  me,
  patchMe,
  type GroupAddPolicy,
  type UserPatch,
} from '@/data/api/users';
import {
  biometricsAvailable,
  deviceLock,
  devicePasscodeAvailable,
  setAppLockBiometrics,
  setAppLockDevicePasscode,
  setAppLockEnabled,
  setAppLockTimeout,
  setAppLockWithDevice,
  useAppLockPrefs,
} from '@/data/app-lock';
import { canUseDeviceAuthentication, LOCK_TIMEOUTS_MS, type DeviceLock, type LockTimeoutMs } from '@/data/app-lock-policy';
import { getCurrentUser, getSessionPhone, setUser } from '@/data/auth-store';
import { askCode, reauthenticate } from '@/data/credential-code';
import { showToast } from '@/data/toast-store';
import { hasLockCode, isValidCode, setLockCode } from '@/data/chat-lock';

import {
  apiLoadOnboardingChoices,
  apiSaveOnboardingChoices,
  getNotifPrefs,
  patchNotifPrefs,
  type NotifCategory,
} from '@/data/api/notifications';
import { PAUSE_CHOICES, pauseEnd, pauseSeconds, readPause } from '@/data/notif-pause';
import { chosenIn, noteNotifChoices, reachOf, useNotifChoices } from '@/data/notif-only';
import { registerPushWithServer } from '@/data/push';
import { useProfile } from '@/data/profile-store';
import { noteStoryReshareDefault, setStoryReshareDefault, useStoryReshareDefault } from '@/data/story-reshare';
import { openInApp } from '@/data/browser';
import { askToDeleteAccount, askToSignOut } from '@/data/leave-account';
import { privacyPolicyUrl } from '@/data/terms/text';
import { askForGifs } from '@/data/gif/ask';
import { setGifConsent, useGifConsent } from '@/data/gif/consent';
import { bootstrapWinkPrefs, setWinkAutoplay, useWinkAutoplay } from '@/data/wink-prefs';
import {
  getActivePack,
  setSchemePreference,
  type SchemePreference,
  useActiveThemeId,
} from '@/data/theme-store';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';

type Visibility = 'everyone' | 'contacts' | 'nobody';

const APP_VERSION = '1.0.0';
const FAQ_URL = 'https://github.com/CreadorLanda/yo/blob/main/docs/central/faq.md';

export default function SettingsScreen() {
  const { colors, isDark, schemePreference, card } = useTheme();
  const gallery = useGalleryDoor();
  const mine = useAllInstalled();
  const dev = useDevMode();
  const profile = useProfile();
  // Subscribe so the marketplace row refreshes when a pack is applied.
  useActiveThemeId();
  const activePack = getActivePack();

  // Privacy, loaded from the account and written back on change. These were
  // React state and nothing else: every switch reset itself the moment you
  // left the screen, and none of it ever reached the server.
  const [lastSeen, setLastSeen] = useState<Visibility>('everyone');
  const [profilePhoto, setProfilePhoto] = useState<Visibility>('everyone');
  const [isPublic, setIsPublic] = useState(true);
  const [readReceipts, setReadReceipts] = useState(true);
  const [groupAdd, setGroupAdd] = useState<GroupAddPolicy>('everyone');
  const [ghostMode, setGhostMode] = useState(false);
  const [ghostModeBusy, setGhostModeBusy] = useState(false);
  const [ghostModeExpiresAt, setGhostModeExpiresAt] = useState<string | undefined>();
  const [ghostModeNow, setGhostModeNow] = useState(() => Date.now());
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [privacyLoaded, setPrivacyLoaded] = useState(false);
  const storyReshare = useStoryReshareDefault();
  // Winks play by themselves when read (#126); a device setting.
  const winkAutoplay = useWinkAutoplay();
  const gifsAllowed = useGifConsent();
  useEffect(() => {
    void bootstrapWinkPrefs();
  }, []);
  const privacyRequestId = useRef(0);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const requestId = ++privacyRequestId.current;
      me()
        .then((u) => {
          if (cancelled || requestId !== privacyRequestId.current) return;
          setLastSeen(u.last_seen_visibility ?? 'everyone');
          setProfilePhoto(u.photo_visibility ?? 'everyone');
          setReadReceipts(u.read_receipts !== false);
          setGroupAdd(u.group_add_policy ?? 'everyone');
          setIsPublic(u.username_public !== false);
          noteStoryReshareDefault(u.story_mention_reshare !== false);
          setGhostMode(u.ghost_mode === true);
          setGhostModeExpiresAt(u.ghost_mode_expires_at);
          setEmail(u.email ?? '');
          setEmailVerified(u.email_verified === true);
          // Not from the server: it holds a hash of the number, never the
          // number. The device is the only place that can answer this.
          void getSessionPhone().then(setPhone);
          setPrivacyLoaded(true);
        })
        .catch(() => {
          if (!cancelled && requestId === privacyRequestId.current) setPrivacyLoaded(true);
        });
      const onAppStateChange = (state: string) => {
        if (state !== 'active') return;
        const foregroundRequestId = ++privacyRequestId.current;
        me()
          .then((u) => {
            if (cancelled || foregroundRequestId !== privacyRequestId.current) return;
            setGhostMode(u.ghost_mode === true);
            setGhostModeExpiresAt(u.ghost_mode_expires_at);
            setGhostModeNow(Date.now());
          })
          .catch(() => {});
      };
      const appStateSubscription = AppState.addEventListener('change', onAppStateChange);
      return () => {
        cancelled = true;
        appStateSubscription.remove();
      };
    }, []),
  );

  useEffect(() => {
    if (!ghostMode || !ghostModeExpiresAt) return;
    const refreshClock = () => setGhostModeNow(Date.now());
    const expiry = new Date(ghostModeExpiresAt).getTime();
    const refreshProfile = () => {
      const requestId = ++privacyRequestId.current;
      me()
        .then((u) => {
          if (requestId !== privacyRequestId.current) return;
          setGhostMode(u.ghost_mode === true);
          setGhostModeExpiresAt(u.ghost_mode_expires_at);
          setGhostModeNow(Date.now());
        })
        .catch(() => {
          if (requestId !== privacyRequestId.current) return;
          // The server still enforces expiry; the local UI should not claim
          // an active session after its last known deadline.
          setGhostMode(false);
          setGhostModeExpiresAt(undefined);
        });
    };
    const interval = setInterval(refreshClock, 30_000);
    const timeout = setTimeout(refreshProfile, Math.max(0, expiry - Date.now()) + 100);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [ghostMode, ghostModeExpiresAt]);

  /**
   * Optimistic, with a rollback.
   *
   * A privacy switch that silently fails to save is worse than one that
   * refuses: the person believes they are hidden and they are not.
   */
  const savePrivacy = useCallback(
    (patch: UserPatch, rollback: () => void) => {
      if (!privacyLoaded) return;
      patchMe(patch).catch(() => {
        rollback();
        appAlert(t('settings.privacy_failed_title'), t('settings.privacy_failed_body'));
      });
    },
    [privacyLoaded],
  );

  const refreshCredentialState = async () => {
    const u = await me();
    setEmail(u.email ?? '');
    setEmailVerified(u.email_verified === true);
    await setUser(u);
  };

  const withReauthentication = (onCode: (code: string) => Promise<void>) => void reauthenticate(phone, onCode);

  const verifyPendingEmail = async (code: string) => {
    await authEmailVerify(code);
    await refreshCredentialState();
    appAlert(t('settings.email_verified_title'), t('settings.email_verified_body'));
  };

  const requestEmailChange = () => {
    appPrompt(t('settings.email_prompt_title'), {
      message: t('settings.email_prompt_body'),
      placeholder: t('settings.email_placeholder'),
      keyboard: 'default',
      cancelLabel: t('common.cancel'),
      submitLabel: t('common.continue'),
      onSubmit: async (value) => {
        const next = value.trim().toLowerCase();
        if (!next || !next.includes('@') || next.includes(' ')) return false;
        withReauthentication(async (reauthCode) => {
          const res = await authEmailRequest(next, reauthCode);
          setEmail(next);
          setEmailVerified(false);
          if (res.dev_code) {
            await verifyPendingEmail(res.dev_code);
          } else {
            askCode(t('settings.email_code_title'), t('settings.email_code_hint'), verifyPendingEmail);
          }
        });
        return true;
      },
    });
  };

  const requestEmailVerification = () => {
    if (!email) return;
    withReauthentication(async (reauthCode) => {
      const res = await authEmailRequest(email, reauthCode);
      if (res.dev_code) {
        await verifyPendingEmail(res.dev_code);
      } else {
        askCode(t('settings.email_code_title'), t('settings.email_code_hint'), verifyPendingEmail);
      }
    });
  };

  const removeEmail = () => {
    appAlert(t('settings.email_remove_title'), t('settings.email_remove_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.email_remove'),
        style: 'destructive',
        onPress: () =>
          withReauthentication(async (reauthCode) => {
            await authEmailRemove(reauthCode);
            await refreshCredentialState();
          }),
      },
    ]);
  };

  const manageEmail = () => {
    if (!email) {
      requestEmailChange();
      return;
    }
    const actions: DialogButton[] = [
      ...(emailVerified ? [] : [{ text: t('settings.email_verify'), onPress: requestEmailVerification }]),
      { text: t('settings.email_change'), onPress: requestEmailChange },
      { text: t('settings.email_remove'), style: 'destructive', onPress: removeEmail },
      { text: t('common.cancel'), style: 'cancel' },
    ];
    appAlert(t('settings.email'), email, actions);
  };

  const toggleGhostMode = async (enabled: boolean) => {
    if (!privacyLoaded || ghostModeBusy) return;
    const requestId = ++privacyRequestId.current;
    setGhostModeBusy(true);
    setGhostMode(enabled);
    const reconcile = () => {
      const recoveryRequestId = ++privacyRequestId.current;
      void me().then((u) => {
        if (recoveryRequestId !== privacyRequestId.current) return;
        setGhostMode(u.ghost_mode === true);
        setGhostModeExpiresAt(u.ghost_mode_expires_at);
        setGhostModeNow(Date.now());
      }).catch(() => {});
    };
    try {
      const u = enabled ? await activateGhostMode() : await deactivateGhostMode();
      if (requestId !== privacyRequestId.current) {
        reconcile();
        return;
      }
      setGhostMode(u.ghost_mode === true);
      setGhostModeExpiresAt(u.ghost_mode_expires_at);
      setGhostModeNow(Date.now());
    } catch (err) {
      if (requestId !== privacyRequestId.current) {
        reconcile();
        return;
      }
      setGhostMode(!enabled);
      if (enabled && err instanceof ApiError && err.code === 'ghost_mode_daily_limit') {
        appAlert(t('settings.ghost_mode_limit_title'), t('settings.ghost_mode_limit_body'));
      } else if (enabled && err instanceof ApiError && err.code === 'ghost_mode_already_active') {
        appAlert(t('settings.ghost_mode_active_title'), t('settings.ghost_mode_active_body'));
      } else {
        appAlert(t('settings.privacy_failed_title'), t('settings.privacy_failed_body'));
      }
      reconcile();
    } finally {
      setGhostModeBusy(false);
    }
  };

  // Account PIN status (#585 §1): shown, never the PIN itself.
  const [accountPinSet, setAccountPinSet] = useState<boolean | null>(null);
  const [accountPinSetAt, setAccountPinSetAt] = useState<string | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    authPinStatus()
      .then((st) => {
        if (cancelled) return;
        setAccountPinSet(st.pinSet);
        setAccountPinSetAt(st.pinSetAt);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const [notifMessages, setNotifMessages] = useState(true);
  const [notifGroups, setNotifGroups] = useState(true);
  const [notifCalls, setNotifCalls] = useState(true);
  const [notifStories, setNotifStories] = useState(true);
  const [notifLives, setNotifLives] = useState(true);
  const [pausedUntil, setPausedUntil] = useState<number | null>(null);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [notifSaving, setNotifSaving] = useState(false);
  const notifPrefsRef = useRef({ messages: true, groups: true, calls: true, stories: true, lives: true });
  const notifSavingRef = useRef(false);
  // The screen that chooses who may notify changes these switches too.
  const choices = useNotifChoices();
  useEffect(() => {
    if (!choices || notifSavingRef.current) return;
    setNotifMessages(choices.messages);
    setNotifGroups(choices.groups);
    setNotifCalls(choices.calls);
    setNotifStories(choices.stories);
    setNotifLives(choices.lives !== false);
    notifPrefsRef.current = {
      messages: choices.messages,
      groups: choices.groups,
      calls: choices.calls,
      stories: choices.stories,
      lives: choices.lives !== false,
    };
  }, [choices]);
  const onlySome = (category: NotifCategory) =>
    choices && reachOf(choices, category) === 'only'
      ? t('notify_only.only_count', { count: chosenIn(choices, category).length })
      : undefined;
  const [contactsVisible, setContactsVisible] = useState(true);
  const [contactsPrefsLoaded, setContactsPrefsLoaded] = useState(false);

  // Load notification prefs + register Expo/FCM push token with the API.
  useEffect(() => {
    let cancelled = false;
    apiLoadOnboardingChoices()
      .then((prefs) => {
        if (cancelled) return;
        setContactsVisible(prefs.contacts_visible);
        setContactsPrefsLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setContactsPrefsLoaded(true);
      });
    getNotifPrefs()
      .then((p) => {
        noteNotifChoices(getCurrentUser()?.id, p);
        if (cancelled) return;
        setNotifMessages(p.messages);
        setNotifGroups(p.groups);
        setNotifCalls(p.calls);
        setNotifStories(p.stories);
        setNotifLives(p.lives !== false);
        setPausedUntil(readPause(p.paused_until, Date.now()));
        notifPrefsRef.current = {
          messages: p.messages,
          groups: p.groups,
          calls: p.calls,
          stories: p.stories,
          lives: p.lives !== false,
        };
        setPrefsLoaded(true);
        if (p.messages || p.groups || p.calls || p.stories || p.lives) {
          registerPushWithServer().catch(() => {
            /* permission denied / simulator / offline */
          });
        }
      })
      .catch(() => {
        if (!cancelled) setPrefsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const saveContactsVisibility = useCallback((visible: boolean) => {
    setContactsVisible(visible);
    if (!contactsPrefsLoaded) return;
    apiSaveOnboardingChoices({ contacts_visible: visible }).catch(() => {
      setContactsVisible(!visible);
      appAlert(t('settings.privacy_failed_title'), t('settings.privacy_failed_body'));
    });
  }, [contactsPrefsLoaded]);

  // The row goes back to normal by itself when the pause ends. Checked by the
  // minute: a timer does not run while the phone sleeps.
  useEffect(() => {
    if (pausedUntil == null) return;
    const check = () => {
      if (Date.now() >= pausedUntil) setPausedUntil(null);
    };
    const every = setInterval(check, Math.min(60_000, Math.max(1000, pausedUntil - Date.now())));
    const state = AppState.addEventListener('change', check);
    return () => {
      clearInterval(every);
      state.remove();
    };
  }, [pausedUntil]);

  const savePause = (seconds: number) => {
    if (notifSavingRef.current) return;
    notifSavingRef.current = true;
    setNotifSaving(true);
    patchNotifPrefs({ pause_seconds: seconds })
      .then((saved) => {
        const until = readPause(saved.paused_until, Date.now());
        // A server that does not know pauses answers as if all went well.
        if (seconds > 0 && until == null) throw new Error('pause not saved');
        noteNotifChoices(getCurrentUser()?.id, saved);
        setPausedUntil(until);
      })
      .catch(() => appAlert(t('settings.privacy_failed_title'), t('settings.privacy_failed_body')))
      .finally(() => {
        notifSavingRef.current = false;
        setNotifSaving(false);
      });
  };

  const pickPause = () => {
    appAlert(t('settings.notif_pause'), t('settings.notif_pause_body'), [
      ...(pausedUntil == null ? [] : [{ text: t('settings.notif_pause_end'), onPress: () => savePause(0) }]),
      ...PAUSE_CHOICES.map((choice) => ({
        text: t(`settings.notif_pause_${choice}`),
        onPress: () => savePause(pauseSeconds(choice, new Date())),
      })),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  };

  const saveNotif = useCallback(
    (patch: {
      messages?: boolean;
      groups?: boolean;
      calls?: boolean;
      stories?: boolean;
      lives?: boolean;
    }) => {
      if (!prefsLoaded || notifSavingRef.current) return;
      const previous = notifPrefsRef.current;
      const next = { ...previous, ...patch };
      notifPrefsRef.current = next;
      if (patch.messages != null) setNotifMessages(patch.messages);
      if (patch.groups != null) setNotifGroups(patch.groups);
      if (patch.calls != null) setNotifCalls(patch.calls);
      if (patch.stories != null) setNotifStories(patch.stories);
      if (patch.lives != null) setNotifLives(patch.lives);
      notifSavingRef.current = true;
      setNotifSaving(true);
      if (next.messages || next.groups || next.calls || next.stories || next.lives) {
        registerPushWithServer().catch(() => {
          /* permission denied / simulator / offline */
        });
      }
      patchNotifPrefs(patch)
        .then((saved) => noteNotifChoices(getCurrentUser()?.id, saved))
        .catch(() => {
          notifPrefsRef.current = previous;
          setNotifMessages(previous.messages);
          setNotifGroups(previous.groups);
          setNotifCalls(previous.calls);
          setNotifStories(previous.stories);
          setNotifLives(previous.lives);
          appAlert(t('settings.privacy_failed_title'), t('settings.privacy_failed_body'));
        })
        .finally(() => {
          notifSavingRef.current = false;
          setNotifSaving(false);
        });
    },
    [prefsLoaded],
  );

  const visibilityLabel = (v: Visibility) =>
    v === 'everyone'
      ? t('settings.visibility_everyone')
      : v === 'contacts'
        ? t('settings.visibility_contacts')
        : t('settings.visibility_nobody');

  // ── App lock ──────────────────────────────────────────────────────────
  const appLock = useAppLockPrefs();
  const [bioAvailable, setBioAvailable] = useState(false);
  const [devicePasscodeAvail, setDevicePasscodeAvail] = useState(false);
  const [phoneLock, setPhoneLock] = useState<DeviceLock>('none');
  const lockWith = phoneLock === 'none' ? null : t(`app_lock.with_${phoneLock}`);

  useEffect(() => {
    let alive = true;
    biometricsAvailable().then((ok) => {
      if (alive) setBioAvailable(ok);
    });
    deviceLock().then((how) => {
      if (alive) setPhoneLock(how);
    });
    devicePasscodeAvailable().then((ok) => {
      if (alive) setDevicePasscodeAvail(ok);
    });
    return () => {
      alive = false;
    };
  }, []);

  /** Same dialog shape the per-chat lock uses, so the two feel like one thing. */
  const promptCode = (title: string, onSubmit: (code: string) => Promise<boolean>) =>
    appPrompt(title, {
      message: t('app_lock.code_hint'),
      placeholder: t('app_lock.code_placeholder'),
      secure: true,
      keyboard: 'number-pad',
      cancelLabel: t('common.cancel'),
      submitLabel: t('common.confirm'),
      onSubmit,
    });

  /**
   * Switching the lock either way asks who it is: the phone, where it can say so, and otherwise the code of the app.
   *
   * Turning it *off* matters as much as turning it on: without the check,
   * anyone holding the phone walks past the lock by opening settings and
   * flipping the switch.
   */
  const toggleAppLock = (next: boolean) => {
    void (async () => {
      if (phoneLock !== 'none' && (next || canUseDeviceAuthentication(appLock))) {
        const done = await setAppLockWithDevice(next, t(next ? 'app_lock.turn_on' : 'app_lock.turn_off'));
        if (done && next) showToast(t('app_lock.is_on'), 'success');
        // Refused with a code of the app at hand, it can still be turned off with that.
        if (done || next || !(await hasLockCode())) return;
      }
      if (next && !(await hasLockCode())) {
        promptCode(t('app_lock.set_code'), async (code) => {
          if (!isValidCode(code)) return false;
          await setLockCode(code);
          await setAppLockEnabled(true, code);
          appAlert(t('app_lock.enabled_title'), t('app_lock.enabled_body'));
          return true;
        });
        return;
      }
      promptCode(next ? t('app_lock.confirm_code') : t('app_lock.disable_code'), async (code) => {
        const ok = await setAppLockEnabled(next, code);
        return ok;
      });
    })();
  };

  /** One way in fewer. The last one does not go before there is a code of the app to open it with. */
  const allowWay = (way: 'biometrics' | 'devicePasscode', on: boolean) => {
    const set = way === 'biometrics' ? setAppLockBiometrics : setAppLockDevicePasscode;
    void (async () => {
      const left = canUseDeviceAuthentication({ ...appLock, [way]: on });
      if (left || (await hasLockCode())) return set(on);
      promptCode(t('app_lock.set_code'), async (code) => {
        if (!isValidCode(code)) return false;
        await setLockCode(code);
        await set(on);
        return true;
      });
    })();
  };

  const timeoutLabel = (ms: number) =>
    ms === 0 ? t('app_lock.timeout_immediately') : t('app_lock.timeout_minutes', { n: ms / 60000 });

  const pickTimeout = () => {
    appAlert(
      t('app_lock.timeout'),
      undefined,
      LOCK_TIMEOUTS_MS.map((ms) => ({
        text: timeoutLabel(ms),
        selected: ms === appLock.timeoutMs,
        onPress: () => void setAppLockTimeout(ms as LockTimeoutMs),
      })),
    );
  };

  const pickVisibility = (
    title: string,
    current: Visibility,
    set: (v: Visibility) => void,
    field: 'last_seen_visibility' | 'photo_visibility',
  ) => {
    const opt = (v: Visibility) => ({
      text: visibilityLabel(v),
      selected: v === current,
      onPress: () => {
        set(v);
        savePrivacy({ [field]: v }, () => set(current));
      },
    });
    appAlert(title, undefined, [
      opt('everyone'),
      opt('contacts'),
      opt('nobody'),
      { text: t('settings.cancel'), style: 'cancel' },
    ]);
  };

  const groupAddLabel = (v: GroupAddPolicy) =>
    v === 'invite' ? t('settings.group_add_invite') : visibilityLabel(v);

  const pickGroupAdd = () => {
    const opt = (v: GroupAddPolicy) => ({
      text: groupAddLabel(v),
      selected: v === groupAdd,
      onPress: () => {
        setGroupAdd(v);
        savePrivacy({ group_add_policy: v }, () => setGroupAdd(groupAdd));
      },
    });
    appAlert(t('settings.group_add'), t('settings.group_add_hint'), [
      opt('everyone'),
      opt('contacts'),
      opt('invite'),
      { text: t('settings.cancel'), style: 'cancel' },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={[styles.header, { borderBottomColor: colors.divider }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.backBtn}
          accessibilityLabel={t('auth.back')}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('settings.title')}</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Pressable
          onPress={() => router.push('/profile')}
          style={({ pressed }) => [
            styles.profileCard,
            { backgroundColor: card, borderColor: colors.border },
            pressed && { opacity: 0.7 },
          ]}
          accessibilityRole="button"
          accessibilityLabel={t('profile.title')}
        >
          <Avatar uri={profile.avatarUri} username={profile.username} size={56} style={styles.profileAvatar} />
          <View style={styles.profileText}>
            <View style={styles.profileNameRow}>
              <Text style={[styles.profileName, styles.shrinks, { color: colors.text }]} numberOfLines={1}>
                {profile.name}
              </Text>
              <VerificationBadge kind={badgeKind(profile)} size={17} interactive={false} />
            </View>
            <Text style={[styles.profileUsername, { color: colors.textSecondary }]} numberOfLines={1}>
              {profile.username}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </Pressable>

        <Group title={t('settings.section_account')}>
          {/* The real number, not a placeholder. It is the one thing in this
              section the person cannot look up anywhere else in the app. */}
          <Row
            icon="call-outline"
            label={t('settings.phone')}
            value={phone || t('settings.phone_hidden')}
            onPress={() => router.push('/change-phone')}
          />
          <Row
            icon="mail-outline"
            label={t('settings.email')}
            value={email ? `${email}${emailVerified ? '' : ` · ${t('settings.email_unverified')}`}` : t('settings.email_empty')}
            onPress={manageEmail}
          />
          <Row icon="trash-outline" label={t('settings.delete_account')} danger onPress={askToDeleteAccount} last />
        </Group>

        <Group title={t('settings.section_privacy')}>
          <Row
            icon="eye-outline"
            label={t('settings.last_seen')}
            value={visibilityLabel(lastSeen)}
            onPress={() => pickVisibility(t('settings.last_seen'), lastSeen, setLastSeen, 'last_seen_visibility')}
          />
          <Row
            icon="image-outline"
            label={t('settings.profile_photo')}
            value={visibilityLabel(profilePhoto)}
            onPress={() => pickVisibility(t('settings.profile_photo'), profilePhoto, setProfilePhoto, 'photo_visibility')}
          />
          <Row
            icon="person-add-outline"
            label={t('settings.group_add')}
            value={groupAddLabel(groupAdd)}
            onPress={pickGroupAdd}
          />
          {/* Chosen while signing up, and for good until it was also here (#813). */}
          <Row
            icon={isPublic ? 'globe-outline' : 'lock-closed-outline'}
            label={t('settings.public_account')}
            below={<Text style={[styles.rowHint, { color: colors.textSecondary }]}>{t(isPublic ? 'settings.public_account_on' : 'settings.public_account_off')}</Text>}
            control={
              <Switch
                value={isPublic}
                disabled={!privacyLoaded}
                onValueChange={(v) => {
                  setIsPublic(v);
                  savePrivacy({ username_public: v }, () => setIsPublic(!v));
                }}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <Row
            icon="people-outline"
            label={t('settings.contacts_discovery')}
            below={<Text style={[styles.rowHint, { color: colors.textSecondary }]}>{t('settings.contacts_discovery_hint')}</Text>}
            control={
              <Switch
                value={contactsVisible && isPublic}
                disabled={!contactsPrefsLoaded || !isPublic}
                onValueChange={saveContactsVisibility}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <Row
            icon="ban-outline"
            label={t('settings.blocked')}
            onPress={() => router.push('/blocked')}
          />
          {/* The default for new stories (#655); each story can still say otherwise. */}
          <Row
            icon="repeat"
            label={t('settings.story_mention_reshare')}
            below={<Text style={[styles.rowHint, { color: colors.textSecondary }]}>{t('settings.story_mention_reshare_hint')}</Text>}
            control={
              <Switch
                value={storyReshare}
                disabled={!privacyLoaded}
                onValueChange={(v) => {
                  setStoryReshareDefault(v).catch(() =>
                    appAlert(t('settings.privacy_failed_title'), t('settings.privacy_failed_body')),
                  );
                }}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <Row
            icon="checkmark-done-outline"
            label={t('settings.read_receipts')}
            value={readReceipts ? undefined : t('settings.read_receipts_off')}
            control={
              <Switch
                value={readReceipts}
                onValueChange={(v) => {
                  setReadReceipts(v);
                  savePrivacy({ read_receipts: v }, () => setReadReceipts(!v));
                }}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
          />
          {/* Below read receipts on purpose: it is the wider switch, and
              turning it on makes the one above it moot. */}
          <Row
            icon="eye-off-outline"
            label={t('settings.ghost_mode')}
            value={
              ghostMode
                ? t('settings.ghost_mode_remaining', {
                    time: formatGhostModeRemaining(ghostModeExpiresAt, ghostModeNow),
                  })
                : t('settings.ghost_mode_off')
            }
            control={
              <Switch
                value={ghostMode}
                disabled={!privacyLoaded || ghostModeBusy}
                onValueChange={(v) => void toggleGhostMode(v)}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
            below={<Text style={[styles.rowHint, { color: colors.textSecondary }]}>{t('settings.ghost_mode_hint')}</Text>}
            last
          />
        </Group>

        <Group title={t('settings.section_security')}>
          <Row
            icon={phoneLock === 'fingerprint' || phoneLock === 'touch_id' ? 'finger-print-outline' : 'lock-closed-outline'}
            label={lockWith ? t('app_lock.row_with', { what: lockWith }) : t('app_lock.row')}
            below={lockWith && !appLock.enabled ? <Text style={[styles.rowHint, { color: colors.textSecondary }]}>{phoneLock === 'passcode' ? t('app_lock.hint_passcode') : t('app_lock.hint', { what: lockWith })}</Text> : undefined}
            control={
              <Switch
                value={appLock.enabled}
                onValueChange={toggleAppLock}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
          />
          {appLock.enabled ? (
            <>
              <Row
                icon="time-outline"
                label={t('app_lock.timeout')}
                value={timeoutLabel(appLock.timeoutMs)}
                onPress={pickTimeout}
              />
              {/* Only offered where the device has biometrics enrolled. */}
              {bioAvailable ? (
                <Row
                  icon="finger-print-outline"
                  label={t('app_lock.biometrics')}
                  value={appLock.biometrics ? undefined : t('app_lock.off')}
                  control={
                    <Switch
                      value={appLock.biometrics}
                      onValueChange={(v) => allowWay('biometrics', v)}
                      trackColor={{ false: colors.border, true: colors.primary }}
                      thumbColor="#FFFFFF"
                    />
                  }
                />
              ) : (
                <Row
                  icon="finger-print-outline"
                  label={t('app_lock.biometrics')}
                  value={t('app_lock.biometrics_unavailable')}
                />
              )}
              {devicePasscodeAvail ? (
                <Row
                  icon="keypad-outline"
                  label={t('app_lock.device_passcode')}
                  value={appLock.devicePasscode ? undefined : t('app_lock.off')}
                  control={
                    <Switch
                      value={appLock.devicePasscode}
                      onValueChange={(v) => allowWay('devicePasscode', v)}
                      trackColor={{ false: colors.border, true: colors.primary }}
                      thumbColor="#FFFFFF"
                    />
                  }
                />
              ) : null}
            </>
          ) : null}
          <Row
            icon="keypad-outline"
            label={t('account_pin.create_title')}
            tip="pin"
            value={
              accountPinSet == null
                ? undefined
                : accountPinSet
                  ? accountPinSetAt
                    ? t('account_pin.active_since', { date: formatPinSetAt(accountPinSetAt, getLocale()) })
                    : t('account_pin.active_since_plain')
                  : t('account_pin.none')
            }
            below={
              accountPinSet === false ? (
                <Text style={[styles.rowHint, { color: colors.textSecondary }]}>{t('account_pin.none_hint')}</Text>
              ) : (
                <Text style={[styles.rowHint, { color: colors.textSecondary }]}>{t('account_pin.section_hint')}</Text>
              )
            }
            onPress={() => router.push('/account-pin')}
          />
          <Row
            icon="key-outline"
            label={t('key_backup.row')}
            below={
              <Text style={[styles.rowHint, { color: colors.textSecondary }]}>{t('key_backup.row_hint')}</Text>
            }
            tip="backup"
            onPress={() => {
              guideUsed('backup');
              router.push('/key-backup');
            }}
          />
          <Row
            icon="logo-whatsapp"
            label={t('wa_import.row')}
            below={<Text style={[styles.rowHint, { color: colors.textSecondary }]}>{t('wa_import.row_hint')}</Text>}
            onPress={() => router.push('/whatsapp-import')}
          />
          <Row
            icon="phone-portrait-outline"
            label={t('sessions.title')}
            onPress={() => router.push('/sessions')}
            last
          />
        </Group>

        <Group title={t('settings.section_notifications')}>
          <Row
            icon={pausedUntil == null ? 'notifications-outline' : 'notifications-off-outline'}
            label={pausedUntil == null ? t('settings.notif_pause') : t('settings.notif_paused')}
            value={
              pausedUntil == null
                ? undefined
                : t('settings.notif_paused_until', { when: pauseEnd(new Date(pausedUntil), new Date(), getLocale()) })
            }
            onPress={prefsLoaded && !notifSaving ? pickPause : undefined}
          />
          <Row
            icon="chatbubble-outline"
            label={t('settings.notif_messages')}
            value={onlySome('messages')}
            control={
              <Switch
                value={notifMessages}
                disabled={!prefsLoaded || notifSaving}
                onValueChange={(v) => saveNotif({ messages: v })}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <Row
            icon="people-outline"
            label={t('settings.notif_groups')}
            value={onlySome('groups')}
            control={
              <Switch
                value={notifGroups}
                disabled={!prefsLoaded || notifSaving}
                onValueChange={(v) => saveNotif({ groups: v })}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <Row
            icon="call-outline"
            label={t('settings.notif_calls')}
            value={onlySome('calls')}
            control={
              <Switch
                value={notifCalls}
                disabled={!prefsLoaded || notifSaving}
                onValueChange={(v) => saveNotif({ calls: v })}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <Row
            icon="images-outline"
            label={t('settings.notif_stories')}
            value={onlySome('stories')}
            control={
              <Switch
                value={notifStories}
                disabled={!prefsLoaded || notifSaving}
                onValueChange={(v) => saveNotif({ stories: v })}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <Row
            icon="radio-outline"
            label={t('settings.notif_lives')}
            value={onlySome('lives')}
            control={
              <Switch
                value={notifLives}
                disabled={!prefsLoaded || notifSaving}
                onValueChange={(v) => saveNotif({ lives: v })}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <Row
            icon="options-outline"
            label={t('notif_topics.title')}
            below={<Text style={[styles.rowHint, { color: colors.textSecondary }]}>{t('notif_topics.row_hint')}</Text>}
            onPress={() => router.push('/notification-choices')}
          />
          <Row
            icon="person-circle-outline"
            label={t('notify_only.title')}
            onPress={() => router.push('/notify-only')}
            last
          />
        </Group>

        <Group title={t('settings.section_appearance')}>
          <Row
            icon="contrast-outline"
            label={t('settings.theme')}
            below={
              <View style={[styles.segment, { backgroundColor: colors.surfaceMuted }]}>
                {(['system', 'light', 'dark'] as SchemePreference[]).map((choice) => {
                  const active = schemePreference === choice;
                  return (
                    <Pressable
                      key={choice}
                      onPress={() => setSchemePreference(choice)}
                      style={[
                        styles.segmentItem,
                        active && {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          { color: active ? colors.text : colors.textSecondary },
                        ]}
                      >
                        {t(`settings.theme_${choice}`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            }
          />
          <Row
            icon="happy-outline"
            label={t('settings.wink_autoplay')}
            control={
              <Switch
                value={winkAutoplay}
                onValueChange={(v) => void setWinkAutoplay(v)}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
                accessibilityLabel={t('settings.wink_autoplay')}
              />
            }
          />
          <Row
            icon="film-outline"
            label={t('gifs.setting')}
            control={
              <Switch
                value={gifsAllowed}
                onValueChange={(v) => void (v ? askForGifs() : setGifConsent(false))}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
                accessibilityLabel={t('gifs.setting')}
              />
            }
          />
          <Row
            icon="color-palette-outline"
            label={t('settings.theme_marketplace')}
            value={activePack?.name ?? t('settings.theme_default')}
            onPress={() => router.push('/themes')}
          />
          <Row
            icon="brush-outline"
            label={t('settings.theme_customize')}
            value={t('settings.theme_customize_hint')}
            onPress={() => {
              const id = activePack?.id;
              if (activePack?.gallery) {
                // It is somebody else's work: it is used as it is, and one of your own starts from nothing.
                router.push('/themes/create');
              } else if (id && activePack?.isOwned) {
                router.push({ pathname: '/themes/create', params: { edit: id } });
              } else if (id) {
                router.push({ pathname: '/themes/create', params: { fork: id } });
              } else {
                router.push('/themes/create');
              }
            }}
            last
          />
        </Group>

        {gallery || mine.length ? (
          <Group title={t('gallery.title')}>
            {gallery ? <Row icon="storefront-outline" label={t('gallery.visit')} onPress={() => router.push('/gallery' as Href)} /> : null}
            <Row
              icon="albums-outline"
              label={t('gallery.mine')}
              value={mine.some((it) => moreOf(it)) ? t('gallery.mine_waits') : mine.length ? String(mine.length) : undefined}
              onPress={() => router.push('/gallery/mine' as Href)}
              last
            />
          </Group>
        ) : null}

        <Group title={t('connections.section')}>
          <Row
            icon="link-outline"
            label={t('connections.title')}
            value={t('connections.settings_hint')}
            onPress={() => router.push('/connections')}
          />
          <Row
            icon="calendar-outline"
            label={t('events.link_title')}
            value={t('events.link_hint')}
            onPress={() => router.push('/calendar-link')}
            last
          />
        </Group>

        <Group title={t('settings.section_developer')}>
          <Row
            icon="hardware-chip-outline"
            label={t('bots.my_bots')}
            value={t('settings.developer_bots_hint')}
            onPress={() => router.push('/bots')}
          />
          <Row
            icon="code-slash-outline"
            label={t('developer.mode')}
            control={
              <Switch
                value={dev.mode}
                onValueChange={(on) => void askDevMode(on)}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
                accessibilityLabel={t('developer.mode')}
              />
            }
            below={<Text style={[styles.rowHint, { color: colors.textSecondary }]}>{t('developer.mode_hint')}</Text>}
            last={!dev.mode && !dev.tests && !__DEV__}
          />
          {dev.mode ? <Row icon="construct-outline" label={t('developer.title')} value={t('developer.title_hint')} onPress={() => router.push('/developer' as Href)} /> : null}
          {dev.mode || dev.tests ? <Row icon="flask-outline" label={t('testing.title')} onPress={() => router.push('/testing' as Href)} last={!__DEV__} /> : null}
          {__DEV__ ? (
            <>
              <Row icon="grid-outline" label={t('bots.dev_gallery')} onPress={() => router.push('/dev/bot-components')} />
              <Row icon="game-controller-outline" label={t('play.dev_gallery')} onPress={() => router.push('/dev/games')} last />
            </>
          ) : null}
        </Group>

        <Group title={t('settings.section_help')}>
          <Row icon="bulb-outline" label={t('guide.title')} onPress={() => router.push('/guide')} />
          <Row icon="sparkles-outline" label={t('settings.help_welcome')} onPress={() => openIntro('welcome')} />
          <Row icon="gift-outline" label={t('settings.help_news')} onPress={() => openIntro('news')} />
          <Row
            icon="help-circle-outline"
            label={t('settings.help_faq')}
            onPress={() => {
              void openInApp(FAQ_URL).catch(() =>
                appAlert(t('chats.action_failed_title'), t('chats.action_failed_body')),
              );
            }}
            last
          />
        </Group>

        <Group title={t('settings.section_about')}>
          <Row icon="information-circle-outline" label={t('settings.about_version')} value={APP_VERSION} />
          <Row icon="document-text-outline" label={t('settings.about_terms')} onPress={() => router.push('/terms')} />
          <Row
            icon="shield-checkmark-outline"
            label={t('settings.about_privacy')}
            onPress={() => {
              void openInApp(privacyPolicyUrl(getLocale())).catch(() =>
                appAlert(t('chats.action_failed_title'), t('chats.action_failed_body')),
              );
            }}
            last
          />
        </Group>

        <Group title={t('settings.section_session')}>
          <Row
            icon="log-out-outline"
            label={t('settings.logout')}
            danger
            onPress={askToSignOut}
            last
          />
        </Group>
      </ScrollView>
      <Tips screen="settings" not={accountPinSet === false ? undefined : ['pin']} />
    </SafeAreaView>
  );
}

function formatGhostModeRemaining(expiresAt: string | undefined, now: number): string {
  if (!expiresAt) return '0m';
  const seconds = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.ceil((seconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${Math.max(1, minutes)}m`;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const { colors, card } = useTheme();
  return (
    <View style={styles.group}>
      <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>{title}</Text>
      <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
        {children}
      </View>
    </View>
  );
}

function Row({
  icon,
  label,
  value,
  danger,
  onPress,
  control,
  below,
  last,
  tip,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  danger?: boolean;
  onPress?: () => void;
  control?: ReactNode;
  below?: ReactNode;
  last?: boolean;
  /** The tip that speaks of this row. */
  tip?: string;
}) {
  const { colors } = useTheme();
  const tint = danger ? colors.danger : colors.text;
  return (
    <Pressable
      ref={tip ? tipSpot(tip) : undefined}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.rowWrap,
        pressed && onPress ? { backgroundColor: colors.surfaceMuted } : null,
      ]}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      <View style={styles.row}>
        <Ionicons name={icon} size={21} color={danger ? colors.danger : colors.textSecondary} />
        <Text style={[styles.rowLabel, { color: tint }]} numberOfLines={2}>
          {label}
        </Text>
        {value ? (
          <Text style={[styles.rowValue, { color: colors.textSecondary }]} numberOfLines={1}>
            {value}
          </Text>
        ) : null}
        {control ?? (onPress && !danger ? (
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        ) : null)}
      </View>
      {below ? <View style={styles.below}>{below}</View> : null}
      {/* Inset to the label, so the icons read as one column. */}
      {!last ? (
        <View style={[styles.rowDivider, { backgroundColor: colors.divider }]} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { ...Typography.h3 },
  rowHint: { ...Typography.caption, paddingLeft: 41, paddingRight: Spacing.md, paddingBottom: Spacing.sm },

  body: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.xl,
  },

  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: Radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  profileAvatar: {
    width: 56,
    height: 56,
    borderRadius: Radii.pill,
  },
  profileText: { flex: 1, gap: 2 },
  profileNameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  shrinks: { flexShrink: 1 },
  profileName: { ...Typography.h3 },
  profileUsername: { ...Typography.callout },

  group: { gap: Spacing.sm },
  groupTitle: {
    ...Typography.micro,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginLeft: Spacing.lg,
  },
  card: {
    borderRadius: Radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },

  rowWrap: {
    paddingHorizontal: Spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md + 2,
    minHeight: Sizes.control,
    paddingVertical: Spacing.sm + 2,
  },
  rowDivider: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    left: Spacing.lg + 21 + Spacing.md + 2,
    height: StyleSheet.hairlineWidth,
  },
  rowLabel: { ...Typography.body, flex: 1 },
  rowValue: { ...Typography.callout, maxWidth: 170, textAlign: 'right' },
  below: {
    paddingLeft: 21 + Spacing.md + 2,
    paddingBottom: Spacing.md,
    paddingTop: 2,
  },

  segment: {
    flexDirection: 'row',
    borderRadius: Radii.md,
    padding: 3,
    gap: 3,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
  },
  segmentText: { ...Typography.label },


});
