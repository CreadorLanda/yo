/** Match exact handles from the real participants in this conversation. */
export function mentionsInText(text: string, knownUsernames: string[]): string[] {
  const known = new Set(knownUsernames.map((name) => name.replace(/^@/, '').toLowerCase()).filter(Boolean));
  const found = new Set<string>();
  const mentionPattern = /(?:^|[^a-z0-9_])@([a-z0-9_]{3,20})(?![a-z0-9_])/gi;
  for (const match of text.matchAll(mentionPattern)) {
    const handle = match[1].toLowerCase();
    if (known.has(handle)) found.add(handle);
  }
  return [...found];
}
