import Link from '@docusaurus/Link';

import styles from './doors.module.css';

type Door = { to: string; name: string; about: string; more?: readonly { to: string; name: string }[] };

/** The ways in: a name, one line that says what is behind it, and where it goes. */
export function Doors({ of }: { of: readonly Door[] }) {
  return (
    <div className={styles.doors}>
      {of.map(({ to, name, about, more }) => (
        <section key={to} className={styles.door}>
          <h2 className={styles.name}>
            <Link to={to}>{name}</Link>
          </h2>
          <p className={styles.about}>{about}</p>
          {more ? (
            <ul className={styles.more}>
              {more.map((it) => (
                <li key={it.to}>
                  <Link to={it.to}>{it.name}</Link>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </div>
  );
}
