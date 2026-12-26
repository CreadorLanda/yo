import { api, getBaseUrl } from './client';

/** A person's calendar link (#336): whoever has it can read when their events are. */
export type CalendarFeed = { url: string; createdAt: string };

type FeedDTO = { feed: { path: string; created_at: string } | null };

const read = ({ feed }: FeedDTO): CalendarFeed | null =>
  feed ? { url: `${getBaseUrl().replace(/\/+$/, '')}${feed.path}`, createdAt: feed.created_at } : null;

export const getCalendarFeed = () => api.get<FeedDTO>('/api/calendar/feed').then(read);

/** A new link. The one before stops working. */
export const newCalendarFeed = () => api.post<FeedDTO>('/api/calendar/feed', {}).then(read);

export const endCalendarFeed = () => api.del<void>('/api/calendar/feed');
