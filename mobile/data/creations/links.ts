import { officialHosts } from '@/data/link-policy';

/** The public addresses of the platform, all under `/z` (docs/tech/creators.md, section 4.5). */
const link = (path: string): string => {
  const host = officialHosts()[0];
  return host ? `https://${host}/z/${path}` : `zwosocial://z/${path}`;
};

export const creationLink = (id: string): string => link(encodeURIComponent(id));
export const makerLink = (handle: string): string => link(`@${encodeURIComponent(handle)}`);
