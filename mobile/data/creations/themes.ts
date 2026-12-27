import { readDesign } from '@/data/creations/design';
import { onTakenBack } from '@/data/creations/grants';
import { packageOf } from '@/data/creations/install';
import { allInstalled, installed, onInstalled, type Installed } from '@/data/creations/installed';
import { readManifest } from '@/data/creations/manifest';
import { said } from '@/data/creations/model';
import { offList, onOffList } from '@/data/creations/off-list';
import { stopOfId } from '@/data/creations/running';
import { offReason } from '@/data/creations/seal';
import { onUpdated } from '@/data/creations/updates';
import { dropGalleryTheme, galleryThemes, putGalleryTheme } from '@/data/theme-store';

/**
 * The themes that were installed, beside the ones the person has: each goes to
 * the theme store when it comes, is changed when a new version does, and leaves
 * when it is removed or switched off. The theme store keeps its own copy, since
 * the first thing the app draws is already in the theme.
 */
async function put(it: Installed): Promise<void> {
  const files = packageOf(it);
  const manifest = readManifest(it.manifest, { id: it.id, kind: it.kind, release: it.release, files: files.files, permissions: it.permissions, network: it.network });
  const text = manifest?.mod?.theme ? await files.text(manifest.mod.theme) : null;
  const design = text ? readDesign(text, { id: it.id, name: it.name, by: it.by.name, about: said(it.about, 'en') }) : null;
  // Taken away, switched off, or another version of it by now: that is what counts.
  if (!design || installed(it.id)?.build !== it.build || stopOfId(it.id)) return;
  // A picture that is not in the package would be a hole in the page.
  const pictures = Object.fromEntries(Object.entries(design.pictures).filter(([, path]) => files.has(path)));
  putGalleryTheme({ ...design.pack, gallery: { build: it.build, hash: it.hash, url: it.url, pictures } });
}

const known = (it: Installed) => galleryThemes().some((p) => p.id === it.id && p.gallery?.build === it.build);

/** What is installed and what the theme store has, made the same. */
function settle(): void {
  // One from a computer is worn from its own page (data/creations/work.ts), and is not one of the person's.
  for (const it of allInstalled()) if (it.kind === 'theme' && !it.over && !known(it) && !stopOfId(it.id)) void put(it).catch(() => {});
}

export function watchThemes(): () => void {
  const checkOff = () => {
    // Also those of somebody who signed out: a theme stays on the phone, and what is off is off.
    for (const p of galleryThemes()) if (p.gallery && offReason(offList(), p.id, p.gallery.build) !== null) dropGalleryTheme(p.id);
  };
  settle();
  checkOff();
  const offs = [
    onInstalled(settle),
    onOffList(checkOff),
    onUpdated((it) => {
      if (it.kind === 'theme') void put(it).catch(() => {});
    }),
    onTakenBack(({ id, permission }) => {
      if (permission) return;
      // A new version is on its way to take its place, and is no reason to go back to another theme.
      if (installed(id) && !stopOfId(id)) return;
      dropGalleryTheme(id);
    }),
  ];
  return () => offs.forEach((off) => off());
}
