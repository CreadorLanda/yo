import type Ionicons from '@expo/vector-icons/Ionicons';

import type { ActivityKind } from '@/data/activity-route';

/**
 * What the activity tab tells of, in words people would choose by: a filter of
 * one's own is made of these, and each is received, kept quiet or stopped.
 * Every kind is in exactly one of them.
 */
export type NotifTopic = {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  kinds: readonly ActivityKind[];
  /**
   * Not a choice of its own: the account and its connections always tell, and
   * a mention in a group is found on this phone and follows the group.
   */
  fixed?: 'always' | 'group';
};
export type NotifSection = { key: 'stories' | 'posts' | 'channels' | 'lives' | 'games' | 'chats' | 'apps'; topics: readonly NotifTopic[] };

export const NOTIF_SECTIONS: readonly NotifSection[] = [
  {
    key: 'stories',
    topics: [
      { key: 'story_reactions', icon: 'heart-outline', kinds: ['story_reaction'] },
      { key: 'story_comments', icon: 'chatbubble-outline', kinds: ['story_comment'] },
      { key: 'story_replies', icon: 'arrow-undo-outline', kinds: ['story_comment_reply'] },
      { key: 'story_mentions', icon: 'at-outline', kinds: ['story_mention', 'story_comment_mention'] },
      { key: 'story_reshares', icon: 'repeat-outline', kinds: ['story_reshared'] },
      {
        key: 'story_collabs',
        icon: 'people-outline',
        kinds: [
          'story_collab_invite', 'story_collab_accepted', 'story_collab_declined', 'story_collab_contribution',
          'story_collab_left', 'story_collab_removed', 'story_collab_ended', 'story_collab_expiring',
        ],
      },
      { key: 'story_recap', icon: 'stats-chart-outline', kinds: ['story_recap'] },
    ],
  },
  {
    key: 'posts',
    topics: [
      { key: 'post_reactions', icon: 'heart-outline', kinds: ['post_reaction'] },
      { key: 'post_comments', icon: 'chatbubble-outline', kinds: ['post_comment'] },
      { key: 'post_replies', icon: 'arrow-undo-outline', kinds: ['post_comment_reply'] },
      { key: 'post_mentions', icon: 'at-outline', kinds: ['post_comment_mention'] },
    ],
  },
  {
    key: 'channels',
    topics: [
      { key: 'channel_posts', icon: 'megaphone-outline', kinds: ['channel_post'] },
      { key: 'channel_lives', icon: 'radio-outline', kinds: ['channel_live'] },
      { key: 'channel_replies', icon: 'arrow-undo-outline', kinds: ['channel_comment_reply'] },
      { key: 'channel_mentions', icon: 'at-outline', kinds: ['channel_comment_mention'] },
    ],
  },
  {
    key: 'lives',
    topics: [
      { key: 'lives_started', icon: 'radio-outline', kinds: ['live_started'] },
      { key: 'live_invites', icon: 'person-add-outline', kinds: ['live_invite', 'live_cohost_invite'] },
    ],
  },
  {
    key: 'games',
    topics: [
      { key: 'game_tables', icon: 'game-controller-outline', kinds: ['game_invite', 'game_request', 'game_accepted'] },
      { key: 'game_wanted', icon: 'search-outline', kinds: ['game_wanted', 'game_wanted_anyone'] },
    ],
  },
  {
    key: 'chats',
    topics: [
      { key: 'missed_calls', icon: 'call-outline', kinds: ['call_missed'] },
      { key: 'chat_accepted', icon: 'checkmark-circle-outline', kinds: ['chat_accepted'] },
      { key: 'anon_invites', icon: 'glasses-outline', kinds: ['anon_invite'] },
      { key: 'group_events', icon: 'calendar-outline', kinds: ['event_reminder', 'event_starting'] },
      { key: 'group_mentions', icon: 'at-outline', kinds: ['group_mention'], fixed: 'group' },
    ],
  },
  {
    key: 'apps',
    topics: [
      { key: 'apps', icon: 'apps-outline', kinds: ['app_event'] },
      { key: 'tests', icon: 'flask-outline', kinds: ['creation_test_invite'] },
      {
        key: 'creations',
        icon: 'construct-outline',
        kinds: ['creation_approved', 'creation_refused', 'creation_off', 'creation_feedback', 'creation_error', 'creator_answered'],
      },
      { key: 'my_bots', icon: 'hardware-chip-outline', kinds: ['bot_verified', 'bot_rejected'] },
      {
        key: 'security',
        icon: 'shield-checkmark-outline',
        kinds: ['new_login', 'credential_changed', 'app_expired', 'chat_no_contact', 'creator_strike', 'creator_closed', 'creator_opened'],
        fixed: 'always',
      },
    ],
  },
];

export const NOTIF_TOPICS: readonly NotifTopic[] = NOTIF_SECTIONS.flatMap((s) => s.topics);

export const topicOf = (kind: string): NotifTopic | undefined => NOTIF_TOPICS.find((x) => (x.kinds as readonly string[]).includes(kind));

/** The kinds of some of them. One that no longer exists is left out. */
export const kindsOfTopics = (keys: readonly string[]): ActivityKind[] =>
  NOTIF_TOPICS.filter((x) => keys.includes(x.key)).flatMap((x) => [...x.kinds]);
