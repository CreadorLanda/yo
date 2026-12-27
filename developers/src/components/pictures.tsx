import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import ThemedImage from '@theme/ThemedImage';
import type { ReactNode } from 'react';

import sizes from '../pictures.json';
import styles from './pictures.module.css';

type Name = keyof typeof sizes;
type Picture = {
  name: string;
  /** What is seen, for whoever does not see it. */
  alt: string;
};

/**
 * A picture in the language and the light of whoever reads. scripts/pictures.ts takes
 * them, from the code that is on the page, and writes how big each one is.
 */
function Taken({ name, alt, wide }: Picture & { wide: number }) {
  const { i18n } = useDocusaurusContext();
  const at = useBaseUrl(`/img/creations/${name}.${i18n.currentLocale}`);
  const size = sizes[name as Name] as readonly [number, number] | undefined;
  if (!size) throw new Error(`There is no picture "${name}". Add it to scripts/pictures.mods.ts or pictures.studio.ts and run "bun run pictures".`);
  return <ThemedImage sources={{ light: `${at}.light.webp`, dark: `${at}.dark.webp` }} alt={alt} width={wide} height={Math.round((wide * size[1]) / size[0])} loading="lazy" decoding="async" />;
}

/** A phone, or the part of one that matters. */
export function Phone({ name, alt, children }: Picture & { children?: ReactNode }) {
  return (
    <figure className={styles.phone}>
      <Taken name={name} alt={alt} wide={300} />
      {children ? <figcaption>{children}</figcaption> : null}
    </figure>
  );
}

/** Phones side by side. */
export const Phones = ({ children }: { children: ReactNode }) => <div className={styles.phones}>{children}</div>;

/** The Studio, or another window. */
export function Shot({ name, alt, children }: Picture & { children?: ReactNode }) {
  return (
    <figure className={styles.shot}>
      <Taken name={name} alt={alt} wide={1280} />
      {children ? <figcaption>{children}</figcaption> : null}
    </figure>
  );
}

/** Code on one side, and what it draws on the other. */
export function Seen({ name, alt, children }: Picture & { children: ReactNode }) {
  return (
    <div className={styles.seen}>
      <div className={styles.code}>{children}</div>
      <div className={styles.drawn}>
        <Taken name={name} alt={alt} wide={300} />
      </div>
    </div>
  );
}
