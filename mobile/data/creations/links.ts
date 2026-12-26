import { officialLinkUrl } from '@/data/link-policy';

/** The public addresses of the platform, all under `/z` (docs/tech/creators.md, section 4.5). */
export const creationLink = (id: string): string => officialLinkUrl({ type: 'creation', id });
export const makerLink = (handle: string): string => officialLinkUrl({ type: 'maker', id: handle });
