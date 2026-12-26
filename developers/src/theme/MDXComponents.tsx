import MDXComponents from '@theme-original/MDXComponents';
import TabItem from '@theme/TabItem';
import Tabs from '@theme/Tabs';

import { Doors } from '@site/src/components/doors';
import { Phone, Phones, Seen, Shot } from '@site/src/components/pictures';

/** What every page may use without importing it. */
export default { ...MDXComponents, Tabs, TabItem, Doors, Phone, Phones, Seen, Shot };
