import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { appAlert, appPrompt, type DialogButton } from '@/data/dialog-store';
import { leaveToOnboarding } from '@/data/navigation';
import {
  authEmailRemove,
  authEmailRequest,
  authEmailVerify,
  authPhoneChangeConfirm,
  authPhoneChangeStart,
  authPinStatus,
  authReauthStart,
} from '@/data/api/auth';
import { formatPinSetAt } from '@/data/pin-pad-policy';
import { ApiError } from '@/data/api/client';
import {
  activateGhostMode,
  deactivateGhostMode,
  deleteMe,
  me,
  patchMe,
  type UserPatch,
} from '@/data/api/users';
import {
  biometricsAvailable,
  devicePasscodeAvailable,
  setAppLockBiometrics,
  setAppLockDevicePasscode,
  setAppLockEnabled,
  setAppLockTimeout,
  useAppLockPrefs,
} from '@/data/app-lock';
import { LOCK_TIMEOUTS_MS, type LockTimeoutMs } from '@/data/app-lock-policy';
import { clearSession, getCurrentUser, getSessionPhone, setUser } from '@/data/auth-store';
import { hasLockCode, isValidCode, setLockCode } from '@/data/chat-lock';
import { resetAllStores } from '@/data/reset';

import {
  apiLoadOnboardingChoices,
  apiSaveOnboardingChoices,
  getNotifPrefs,
  patchNotifPrefs,
} from '@/data/api/notifications';
import { PAUSE_CHOICES, pauseEnd, pauseSeconds, readPause } from '@/data/notif-pause';
import { noteNotifPrefs } from '@/data/notif-prefs';
import { registerPushWithServer } from '@/data/push';
import { useProfile } from '@/data/profile-store';
import { noteStoryReshareDefault, setStoryReshareDefault, useStoryReshareDefault } from '@/data/story-reshare';
import { openInApp } from '@/data/browser';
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
  const profile = useProfile();
  // Subscribe so the marketplace row refreshes when a pack is applied.
  useActiveThemeId();
  const activePack = getActivePack();

  // Privacy, loaded from the account and written back on change. These were
  // React state and nothing else: every switch reset itself the moment you
  // left the screen, and none of it ever reached the server.
  const [lastSeen, setLastSeen] = useState<Visibility>('everyone');
  const [profilePhoto, setProfilePhoto] = useState<Visibility>('everyone');
  const [readReceipts, setReadReceipts] = useState(true);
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

  const showCredentialError = (err: unknown) => {
    const code = err instanceof ApiError ? err.code : '';
    if (code === 'credential_unavailable') {
      appAlert(t('settings.credential_failed_title'), t('settings.credential_conflict'));
      return;
    }
    if (code === 'reauthentication_required') {
      appAlert(t('settings.credential_failed_title'), t('settings.reauth_failed'));
      return;
    }
    if (code === 'verification_delivery_unavailable') {
      appAlert(t('settings.credential_failed_title'), t('settings.delivery_unavailable'));
      return;
    }
    appAlert(t('settings.credential_failed_title'), t('settings.credential_failed_body'));
  };

  const promptCredentialCode = (
    title: string,
    message: string,
    onCode: (code: string) => Promise<void>,
  ) =>
    appPrompt(title, {
      message,
      placeholder: t('settings.credential_code_placeholder'),
      secure: true,
      keyboard: 'number-pad',
      cancelLabel: t('common.cancel'),
      submitLabel: t('common.confirm'),
      onSubmit: async (value) => {
        const code = value.trim();
        if (!/^\d{6}$/.test(code)) return false;
        try {
          await onCode(code);
          return true;
        } catch (err) {
          showCredentialError(err);
          return false;
        }
      },
    });

  const withReauthentication = (onCode: (code: string) => Promise<void>) => {
    if (!phone) {
      appAlert(t('settings.credential_failed_title'), t('settings.phone_unavailable'));
      return;
    }
    void authReauthStart(phone)
      .then((res) => {
        if (res.dev_code) {
          return onCode(res.dev_code);
        }
        promptCredentialCode(t('settings.reauth_code_title'), t('settings.reauth_code_hint'), onCode);
      })
      .catch(showCredentialError);
  };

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
            promptCredentialCode(t('settings.email_code_title'), t('settings.email_code_hint'), verifyPendingEmail);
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
        promptCredentialCode(t('settings.email_code_title'), t('settings.email_code_hint'), verifyPendingEmail);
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

  const requestPhoneChange = () => {
    appPrompt(t('settings.phone_change_title'), {
      message: t('settings.phone_change_body'),
      placeholder: t('settings.phone_placeholder'),
      keyboard: 'default',
      cancelLabel: t('common.cancel'),
      submitLabel: t('common.continue'),
      onSubmit: async (value) => {
        const next = value.trim();
        if (!/^\+[1-9]\d{7,14}$/.test(next) || next === phone) return false;
        withReauthentication(async (reauthCode) => {
          const res = await authPhoneChangeStart(next, reauthCode);
          const confirm = async (code: string) => {
            await authPhoneChangeConfirm(code);
            await resetAllStores();
            await clearSession();
            leaveToOnboarding();
          };
          if (res.dev_code) {
            await confirm(res.dev_code);
          } else {
            promptCredentialCode(t('settings.phone_code_title'), t('settings.phone_code_hint'), confirm);
          }
        });
        return true;
      },
    });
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
  const [notifCalls, setNotifCalls] = useState(false);
  const [notifStories, setNotifStories] = useState(true);
  const [notifLives, setNotifLives] = useState(true);
  const [pausedUntil, setPausedUntil] = useState<number | null>(null);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [notifSaving, setNotifSaving] = useState(false);
  const notifPrefsRef = useRef({ messages: true, groups: true, calls: false, stories: true, lives: true });
  const notifSavingRef = useRef(false);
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
        noteNotifPrefs(getCurrentUser()?.id, p);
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
        noteNotifPrefs(getCurrentUser()?.id, saved);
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
        .then((saved) => noteNotifPrefs(getCurrentUser()?.id, saved))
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

  useEffect(() => {
    let alive = true;
    biometricsAvailable().then((ok) => {
      if (alive) setBioAvailable(ok);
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
   * Switching the lock either way asks for the code.
   *
   * Turning it *off* matters as much as turning it on: without the check,
   * anyone holding the phone walks past the lock by opening settings and
   * flipping the switch.
   */
  const toggleAppLock = (next: boolean) => {
    void (async () => {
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

  /**
   * Deleting the account. Two steps, and the second names what goes.
   *
   * The button used to open a dialog whose destructive option had no
   * handler at all — it looked like a decision and did nothing. Now it is
   * real and irreversible, which is exactly why it asks twice.
   */
  const confirmDelete = () =>
    appAlert(t('settings.delete_confirm_title'), t('settings.delete_confirm_body'), [
      { text: t('settings.cancel'), style: 'cancel' },
      {
        text: t('settings.delete_continue'),
        style: 'destructive',
        onPress: () =>
          appAlert(t('settings.delete_final_title'), t('settings.delete_final_body'), [
            { text: t('settings.cancel'), style: 'cancel' },
            {
              text: t('settings.delete'),
              style: 'destructive',
              onPress: () => {
                /*
                 * Leave only if the account actually went.
                 *
                 * This navigated in a `.finally`, so a failed delete looked
                 * exactly like a successful one: a generic dialog for a
                 * moment, then onboarding. And `clearSession()` ran only on
                 * success, so the token stayed in the keychain — the next
                 * launch restored the session and dropped you back into the
                 * account you thought you had deleted.
                 *
                 * The server refused every delete for anyone who had ever sent
                 * a message, so that was the normal path, not the edge case.
                 */
                deleteMe()
                  .then(async () => {
                    // Local state has to go too: the account is gone, and
                    // leaving its history on the device would outlive it.
                    await resetAllStores();
                    await clearSession();
                    leaveToOnboarding();
                  })
                  .catch(() => {
                    // Stay put. The account is still there, and so is the
                    // session that reaches it.
                    appAlert(t('settings.delete_failed_title'), t('settings.delete_failed_body'));
                  });
              },
            },
          ]),
      },
    ]);

  const confirmLogout = () =>
    appAlert(t('settings.logout_title'), t('settings.logout_body'), [
      { text: t('settings.cancel'), style: 'cancel' },
      {
        text: t('settings.logout_confirm'),
        style: 'destructive',
        onPress: () => {
          // Every in-memory store, the encrypted database and the media
          // cache. Each one outlives the account that filled it, so the next
          // person to sign in inherits the last one's data — see data/reset.
          //
          // Before clearSession, not alongside it: the first step unregisters
          // this device for push, and that call needs the token the session
          // is about to erase. Running both at once meant the DELETE went out
          // authenticated-or-not depending on which promise won, so the
          // device stayed subscribed to an account nobody was signed in to.
          // resetAllStores never rejects and each step is bounded.
          void (async () => {
            await resetAllStores();
            await clearSession();
            // Replace only after teardown, so a new session cannot race a
            // pending reset of this account's local stores.
            leaveToOnboarding();
          })();
        },
      },
    ]);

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
            <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1}>
              {profile.name}
            </Text>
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
            onPress={requestPhoneChange}
          />
          <Row
            icon="mail-outline"
            label={t('settings.email')}
            value={email ? `${email}${emailVerified ? '' : ` · ${t('settings.email_unverified')}`}` : t('settings.email_empty')}
            onPress={manageEmail}
          />
          <Row icon="trash-outline" label={t('settings.delete_account')} danger onPress={confirmDelete} last />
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
            icon="people-outline"
            label={t('settings.contacts_discovery')}
            below={<Text style={[styles.rowHint, { color: colors.textSecondary }]}>{t('settings.contacts_discovery_hint')}</Text>}
            control={
              <Switch
                value={contactsVisible}
                disabled={!contactsPrefsLoaded}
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
            icon="lock-closed-outline"
            label={t('app_lock.row')}
            value={appLock.enabled ? undefined : t('app_lock.off')}
            control={
              <Switch
                value={appLock.enabled}
                onValueChange={toggleAppLock}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
            last={!appLock.enabled}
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
                      onValueChange={(v) => void setAppLockBiometrics(v)}
                      trackColor={{ false: colors.border, true: colors.primary }}
                      thumbColor="#FFFFFF"
                    />
                  }
                  last
                />
              ) : (
                <Row
                  icon="finger-print-outline"
                  label={t('app_lock.biometrics')}
                  value={t('app_lock.biometrics_unavailable')}
                  last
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
                      onValueChange={(v) => void setAppLockDevicePasscode(v)}
                      trackColor={{ false: colors.border, true: colors.primary }}
                      thumbColor="#FFFFFF"
                    />
                  }
                  last
                />
              ) : null}
            </>
          ) : null}
          <Row
            icon="keypad-outline"
            label={t('account_pin.create_title')}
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
            onPress={() => router.push('/key-backup')}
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
            control={
              <Switch
                value={notifLives}
                disabled={!prefsLoaded || notifSaving}
                onValueChange={(v) => saveNotif({ lives: v })}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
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
              if (id && activePack?.isOwned) {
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

        <Group title={t('connections.section')}>
          <Row
            icon="link-outline"
            label={t('connections.title')}
            value={t('connections.settings_hint')}
            onPress={() => router.push('/connections')}
            last
          />
        </Group>

        <Group title={t('settings.section_developer')}>
          <Row
            icon="hardware-chip-outline"
            label={t('bots.my_bots')}
            value={t('settings.developer_bots_hint')}
            onPress={() => router.push('/bots')}
            last={!__DEV__}
          />
          {__DEV__ ? (
            <>
              <Row icon="grid-outline" label={t('bots.dev_gallery')} onPress={() => router.push('/dev/bot-components')} />
              <Row icon="game-controller-outline" label={t('play.dev_gallery')} onPress={() => router.push('/dev/games')} last />
            </>
          ) : null}
        </Group>

        <Group title={t('settings.section_help')}>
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
          <Row
            icon="document-text-outline"
            label={t('settings.about_terms')}
            /* socialize.app has never existed, so this row opened a dead
               link. The policy is real and lives in the repository. */
            onPress={() =>
              void openInApp('https://github.com/CreadorLanda/yo/blob/main/docs/security/privacy-policy.md')
            }
            last
          />
        </Group>

        <Group title={t('settings.section_session')}>
          <Row
            icon="log-out-outline"
            label={t('settings.logout')}
            danger
            onPress={confirmLogout}
            last
          />
        </Group>
      </ScrollView>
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
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  danger?: boolean;
  onPress?: () => void;
  control?: ReactNode;
  below?: ReactNode;
  last?: boolean;
}) {
  const { colors } = useTheme();
  const tint = danger ? colors.danger : colors.text;
  return (
    <Pressable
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
        <Text style={[styles.rowLabel, { color: tint }]} numberOfLines={1}>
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
