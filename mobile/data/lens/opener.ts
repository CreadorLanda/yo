import { router, type Href } from 'expo-router';

import type { Opener } from '@/data/creations/openers';

/** What "Open" does with a filter of the gallery: the camera, with it on. */
export const FILTER_OPENER: Opener = { open: (id) => router.push({ pathname: '/camera', params: { filter: id } } as Href) };
