package events

import (
	"fmt"
	"strings"
	"time"
)

const stamp = "20060102T150405Z"

// calendar writes the events as an iCalendar file (RFC 5545).
//
// Each time a repeating event happens is an entry of its own, in UTC. A rule
// would need the zone's whole history of clock changes next to it, and calendar
// apps disagree on what to do without; the link is read again every few hours,
// so a year ahead is as good as forever.
func calendar(list []entry, now time.Time, pt bool) string {
	summary, maybe, about := "ZwoSocial event", " (maybe)", "Open ZwoSocial to see what it is about."
	if pt {
		summary, maybe, about = "Evento no ZwoSocial", " (talvez)", "Abre o ZwoSocial para veres de que se trata."
	}
	var b strings.Builder
	line := func(s string) { b.WriteString(fold(s)) }
	line("BEGIN:VCALENDAR")
	line("VERSION:2.0")
	line("PRODID:-//ZwoSocial//Events//EN")
	line("CALSCALE:GREGORIAN")
	line("METHOD:PUBLISH")
	line("X-WR-CALNAME:ZwoSocial")
	line("REFRESH-INTERVAL;VALUE=DURATION:PT4H")
	line("X-PUBLISHED-TTL:PT4H")

	from, to := now.Add(-feedPast), now.Add(feedAhead)
	written := 0
	for _, e := range list {
		length := e.schedule.EndsAt.Sub(e.schedule.StartsAt)
		// One that began before the window and is still on belongs in it.
		after := from.Add(-length)
		for written < feedEntries {
			start, ok := e.schedule.NextStart(after)
			if !ok || start.After(to) {
				break
			}
			after = start
			written++
			url := fmt.Sprintf("zwosocial://chat/%s?message=%d", e.chatID, e.messageID)
			line("BEGIN:VEVENT")
			line(fmt.Sprintf("UID:event-%d-%s@zwosocial", e.messageID, start.UTC().Format(stamp)))
			line("DTSTAMP:" + e.updatedAt.UTC().Format(stamp))
			line("DTSTART:" + start.UTC().Format(stamp))
			line("DTEND:" + start.Add(length).UTC().Format(stamp))
			if e.maybe {
				line("SUMMARY:" + summary + maybe)
				line("STATUS:TENTATIVE")
			} else {
				line("SUMMARY:" + summary)
				line("STATUS:CONFIRMED")
			}
			line("DESCRIPTION:" + about + `\n` + url)
			line("URL:" + url)
			line("END:VEVENT")
		}
	}
	line("END:VCALENDAR")
	return b.String()
}

// fold ends a line, cut at 75 bytes as the format asks, never inside a letter.
func fold(s string) string {
	var b strings.Builder
	width := 0
	for _, r := range s {
		n := len(string(r))
		if width+n > 75 {
			b.WriteString("\r\n ")
			width = 1
		}
		b.WriteRune(r)
		width += n
	}
	b.WriteString("\r\n")
	return b.String()
}
