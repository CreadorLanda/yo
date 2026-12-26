/**
 * A group event into the person's own calendar (#336): the phone's own form,
 * already filled in, or an .ics file for anywhere else.
 */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { eventToIcs, icsFileName } from '@/data/event-ics';
import { nextTime, type GroupEvent } from '@/data/event-time';

/**
 * Opens the phone's calendar on a new event. Nothing is read from it, and
 * nothing is written until the person saves. False when this phone, or this
 * build of the app, has no such form: the file does the same job.
 */
export async function addToCalendar(e: GroupEvent): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    // Asked for here and not at the top: a build made before this module was
    // added does not have its native half, and must still open the chat.
    const Calendar = await import('expo-calendar');
    // Up to iOS 16 the form itself asks for the calendar.
    if (Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) < 17) {
      const { granted } = await Calendar.requestCalendarPermissionsAsync();
      if (!granted) return false;
    }
    const when = nextTime(e, Date.now()) ?? { start: e.startsAt, end: e.endsAt };
    await Calendar.createEventInCalendarAsync({
      title: e.title,
      startDate: new Date(when.start),
      endDate: new Date(when.end),
      timeZone: e.timeZone,
      location: e.location ?? e.link ?? '',
      notes: [e.description, e.link].filter(Boolean).join('\n\n'),
      ...(e.repeat === 'none' ? {} : { recurrenceRule: { frequency: e.repeat as never } }),
      ...(e.reminderMinutes && Platform.OS === 'ios' ? { alarms: [{ relativeOffset: -e.reminderMinutes }] } : {}),
    });
    return true;
  } catch (err) {
    console.warn('[events] calendar form unavailable:', err);
    return false;
  }
}

/** Hands the event over as a file, to a calendar, a mail or a computer. */
export async function shareEventFile(e: GroupEvent, id: string): Promise<void> {
  const ics = eventToIcs(e, id);
  const name = icsFileName(e.title);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(ics);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/calendar', UTI: 'com.apple.ical.ics' });
}
