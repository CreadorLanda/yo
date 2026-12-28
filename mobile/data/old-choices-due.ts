export type OldChoice = 'notices' | 'found';

/**
 * Which of the two to ask. Of the notices, only with exactly what the old screen
 * saved, all three off, and on a phone that lets us send any. Of being found, not
 * of whoever chose a private account, whom it would not make found.
 */
export function choicesDue(now: {
  prefs: { messages: boolean; groups: boolean; stories: boolean };
  contactsVisible: boolean;
  isPublic: boolean;
  phoneAllows: boolean;
}): OldChoice[] {
  const { messages, groups, stories } = now.prefs;
  return [
    ...(now.phoneAllows && !messages && !groups && !stories ? (['notices'] as const) : []),
    ...(now.isPublic && !now.contactsVisible ? (['found'] as const) : []),
  ];
}
