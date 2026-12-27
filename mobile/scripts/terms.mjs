/**
 * Writes the terms in `docs/` from the text the app shows: `bun scripts/terms.mjs`.
 *
 * People accept what is on the phone, and the stores and the web link to the
 * page, so the two may never say different things. `__tests__/terms.test.ts`
 * fails when they do.
 *
 * Not an entry in package.json: its scripts are part of the native fingerprint.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { en } from '../data/terms/en.ts';
import { TERMS_VERSION, termsDate } from '../data/terms/model.ts';
import { pt } from '../data/terms/pt.ts';

const DOCS = join(import.meta.dir, '..', '..', 'docs');

export function termsPages() {
  return [
    { file: join(DOCS, 'security', 'terms-of-use.md'), text: page(en, `In force since ${termsDate(TERMS_VERSION, 'en-GB')}`, 'en', 'Written by `bun scripts/terms.mjs` from mobile/data/terms/en.ts. Change it there.') },
    { file: join(DOCS, 'pt', 'security', 'terms-of-use.md'), text: page(pt, `Em vigor desde ${termsDate(TERMS_VERSION, 'pt')}`, 'pt', 'Escrito por `bun scripts/terms.mjs` a partir de mobile/data/terms/pt.ts. Altere-o lá.') },
  ];
}

function page(terms, date, locale, note) {
  const policy = locale === 'pt' ? 'Política de Privacidade' : 'Privacy Policy';
  const linked = (s) => s.replaceAll(policy, `[${policy}](privacy-policy.md)`);
  const block = (b) => (typeof b === 'string' ? linked(b) : b.map((i) => `- ${linked(i)}`).join('\n'));
  return [
    `<!-- ${note} -->`,
    `# 📜 ${terms.title}`,
    `**ZwoSocial** · ${date}`,
    linked(terms.intro),
    ...terms.sections.flatMap((s, i) => [`## ${i + 1}. ${s.title}`, ...s.body.map(block)]),
  ].join('\n\n') + '\n';
}

if (import.meta.main) {
  for (const { file, text } of termsPages()) writeFileSync(file, text);
}
