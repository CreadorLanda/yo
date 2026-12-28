import { endCall } from './active-call';
import { stopAllLiveShares } from './live-location';
import { resetChatPrefsCache } from './chat-prefs';
import { resetChatStore } from './chat-store';
import { resetIncomingCall } from './incoming-call';
import { resetIncomingShare } from './incoming-share';
import { resetBlocks } from './block-store';
import { resetCloseFriends } from './close-friends-store';
import { resetActivityFilters } from './activity-filters';
import { resetActivityRules } from './activity-rules';
import { resetActivity } from './activity-store';
import { resetConnections } from './connections-store';
import { resetInbox } from './inbox-store';
import { resetChannelOutbox } from '@/data/channel-outbox';
import { resetInboxOutbox } from './inbox-outbox';
import { resetLives } from './live-store';
import { leaveMedia } from './play-media';
import { resetRival } from '@/data/opponent';
import { resetPlay } from './play-store';
import { resetMentionStore } from './mention-store';
import { resetNotifChoices } from './notif-only';
import { clearOnItsWay } from './on-its-way';
import { resetOutbox } from './outbox';
import { resetNoContact } from './no-contact';
import { forgetAsked } from '@/hooks/use-asked';
import { forgetGalleryLists } from '@/hooks/use-gallery-list';
import { unregisterPushWithServer } from './push';
import { resetDialogs } from './dialog-store';
import { resetAppLock } from './app-lock';
import { relockAll } from './chat-lock';
import { clearE2EEState } from './crypto';
import { wipeLocalHistory } from './db/messages';
import { forgetEmojis } from './emoji-recents';
import { resetEventAnswers } from './event-rsvp';
import { resetFilterStore } from './filter-store';
import { resetIntro } from './intro-store';
import { resetGroupStore } from './group-store';
import { resetLinkCards } from './link-card';
import { resetPostCards } from './channel-card-send';
import { clearMediaCache } from './media-cache';
import { forgetSharedUploads } from './shared-upload';
import { resetStickerStore } from './sticker-store';
import { resetPostStore } from './post-store';
import { resetCollabStore } from './collab-store';
import { resetImports } from './imports-store';
import { resetInAppBanner } from './in-app-banner';
import { resetStoryDrafts } from './story-drafts';
import { resetStoryReshare } from './story-reshare';
import { resetStoryStore } from './story-store';
import { resetThreads } from './thread-cache';
import { resetThreadSync } from './thread-sync';
import { resetBowling } from './bowling/store';
import { resetGifConsent } from './gif/consent';
import { resetMyGifs } from './gif/my-gifs';
import { resetGifProvider } from './gif/provider';
import { resetNotifPrefs } from './notif-prefs';
import { resetFaces } from './character/faces';
import { resetCharacter } from './character/store';
import { resetCreations } from './creations/life';
import { dropShot } from './creations/shot';
import { resetMadeHere } from './lens/made-here';
import { resetMods } from './mods/crew';
import { resetWebTable } from './web-games/at-table';
import { resetWebGames } from './web-games/store';
import { resetWinkPlayed } from './wink-prefs';

/**
 * Everything that has to go when a session ends.
 *
 * Each store keeps its state in module-level variables, which outlive the
 * account that filled them — signing in as someone else inherited the
 * previous user's chats, lists, groups and stories. The story feed made it
 * visible: `isOwn` is decided when a story is fetched, so every one of the
 * previous account's stories came back marked as the new user's own.
 *
 * Collected in one place because the failure is silent and the fix is easy
 * to forget: two of these reset functions already existed and had never been
 * called from anywhere. A new store should be added here at the same time it
 * is written.
 *
 * Nothing here may throw. Logout has to finish even if a piece of it fails,
 * or a user is left signed in to an account they asked to leave.
 */
export async function resetAllStores(): Promise<void> {
  const steps: [string, () => void | Promise<unknown>][] = [
    // First: it needs the session that the rest of this is about to erase.
    ['push token', unregisterPushWithServer],
    // Before the session goes: the hangup has to be accepted by the server.
    ['call', endCall],
    ['event answers', resetEventAnswers],
    ['live location', stopAllLiveShares],
    ['dialogs', resetDialogs],
    ['intro cards', resetIntro],
    ['incoming call', resetIncomingCall],
    ['shared from another app', resetIncomingShare],
    ['shared uploads', forgetSharedUploads],
    ['lives', resetLives],
    ['game table media', leaveMedia],
    ['game tables', resetPlay],
    ['web game table', resetWebTable],
    ['web games', resetWebGames],
    ['character', resetCharacter],
    ['who to play against', resetRival],
    ['faces', resetFaces],
    ['mods', resetMods],
    ['creations', resetCreations],
    ['filters made here', resetMadeHere],
    ['what was asked', forgetAsked],
    ['gallery lists', forgetGalleryLists],
    ['picture of the screen', dropShot],
    ['no-contact', resetNoContact],
    ['blocks', resetBlocks],
    ['close friends', resetCloseFriends],
    ['outbox', resetOutbox],
    ['what is being published', clearOnItsWay],
    ['chats', resetChatStore],
    ['mentions', resetMentionStore],
    ['activity', resetActivity],
    ['notification choices', resetNotifChoices],
    ['activity filters', resetActivityFilters],
    ['activity choices', resetActivityRules],
    ['connected apps', resetConnections],
    ['messages from other apps', resetInbox],
    ['answers to other apps', resetInboxOutbox],
    ['posts on their way to channels', resetChannelOutbox],
    ['threads', resetThreads],
    ['thread sync', resetThreadSync],
    ['chat prefs', resetChatPrefsCache],
    ['notification prefs', resetNotifPrefs],
    ['locks', relockAll],
    ['app-lock', resetAppLock],
    ['filters', resetFilterStore],
    ['groups', resetGroupStore],
    ['link cards', resetLinkCards],
    ['post cards', resetPostCards],
    ['stickers', resetStickerStore],
    ['emojis', forgetEmojis],
    ['stories', resetStoryStore],
    ['story-collabs', resetCollabStore],
    ['in-app-banner', resetInAppBanner],
    ['story drafts', resetStoryDrafts],
    ['story reshare', resetStoryReshare],
    ['posts', resetPostStore],
    ['winks played', resetWinkPlayed],
    ['bowling', resetBowling],
    ['gif search', resetGifProvider],
    ['gif permission', resetGifConsent],
    ['own gifs', resetMyGifs],
    ['imported chats', resetImports],
    ['e2ee', clearE2EEState],
    ['local history', wipeLocalHistory],
    ['media cache', clearMediaCache],
  ];

  for (const [name, run] of steps) {
    try {
      await run();
    } catch (err) {
      // Report and carry on: a store that refuses to clear must not keep
      // the rest of the session alive.
      console.warn(`[reset] ${name} failed to clear:`, err);
    }
  }
}
