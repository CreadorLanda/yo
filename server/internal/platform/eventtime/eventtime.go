// Package eventtime works out when a group event happens (#336): the next time
// a repeating one comes round, and the next moment there is something to tell
// people. The messages module stores the times and the events module acts on
// them, so the arithmetic they share lives here.
package eventtime

import (
	"errors"
	"time"
	// The time zones travel in the binary: the image may not have them.
	_ "time/tzdata"
)

var ErrInvalid = errors.New("invalid_event")

type Repeat string

const (
	Once    Repeat = "none"
	Daily   Repeat = "daily"
	Weekly  Repeat = "weekly"
	Monthly Repeat = "monthly"
)

// Schedule is all the server knows about an event. What it is about is in the
// message, which it cannot read.
type Schedule struct {
	StartsAt time.Time `json:"starts_at"`
	EndsAt   time.Time `json:"ends_at"`
	// TimeZone is an IANA name. A weekly meeting at 18:00 stays at 18:00 when
	// the clocks change, and only the zone can say when that is.
	TimeZone string `json:"time_zone"`
	Repeat   Repeat `json:"repeat"`
	// ReminderMinutes before the start. Nil: only told when it starts.
	ReminderMinutes *int `json:"reminder_minutes,omitempty"`
}

const (
	maxLength = 31 * 24 * time.Hour
	maxAhead  = 10 * 366 * 24 * time.Hour
	// MaxReminder is a week, in minutes.
	MaxReminder = 7 * 24 * 60
)

// Validate refuses what no calendar would hold. A start in the past is fine:
// an event written offline may only get here after it began.
func (s Schedule) Validate(now time.Time) error {
	length := s.EndsAt.Sub(s.StartsAt)
	if s.StartsAt.Year() < 2000 || s.StartsAt.After(now.Add(maxAhead)) || length <= 0 || length > maxLength {
		return ErrInvalid
	}
	// "Local" would be the server's own zone, which means nothing to anyone.
	if s.TimeZone == "" || s.TimeZone == "Local" {
		return ErrInvalid
	}
	if _, err := time.LoadLocation(s.TimeZone); err != nil {
		return ErrInvalid
	}
	// One that repeats ends before it comes round again.
	switch s.Repeat {
	case Once, Monthly:
		if s.Repeat == Monthly && length > 28*24*time.Hour {
			return ErrInvalid
		}
	case Daily:
		if length > 24*time.Hour {
			return ErrInvalid
		}
	case Weekly:
		if length > 7*24*time.Hour {
			return ErrInvalid
		}
	default:
		return ErrInvalid
	}
	if s.ReminderMinutes != nil && (*s.ReminderMinutes < 1 || *s.ReminderMinutes > MaxReminder) {
		return ErrInvalid
	}
	// A reminder as long as the repeat or longer would fall on or before the
	// last start, and only the first one would ever be sent.
	if r := s.ReminderMinutes; r != nil {
		if (s.Repeat == Daily && *r >= 24*60) || (s.Repeat == Weekly && *r >= 7*24*60) {
			return ErrInvalid
		}
	}
	return nil
}

// NextStart is the first time it starts after `after`, or false when there is
// no other.
func (s Schedule) NextStart(after time.Time) (time.Time, bool) {
	if s.StartsAt.After(after) {
		return s.StartsAt, true
	}
	loc, err := time.LoadLocation(s.TimeZone)
	if err != nil || s.Repeat == Once || s.Repeat == "" {
		return time.Time{}, false
	}
	first := s.StartsAt.In(loc)
	days := int(after.Sub(first).Hours() / 24)
	// Start a little early and walk: a change of clocks moves the estimate by
	// an hour, never by a whole step.
	step, n := 1, days-1
	switch s.Repeat {
	case Weekly:
		step, n = 7, days/7-1
	case Monthly:
		n = days/31 - 1
	}
	if n < 1 {
		n = 1
	}
	at := func(n int) (time.Time, bool) {
		y, m, d := first.Date()
		if s.Repeat == Monthly {
			m += time.Month(n)
		} else {
			d += n * step
		}
		t := time.Date(y, m, d, first.Hour(), first.Minute(), first.Second(), 0, loc)
		// A month without that day is skipped, as calendars do with the 31st.
		return t.UTC(), s.Repeat != Monthly || t.Day() == d
	}
	for ; ; n++ {
		if t, ok := at(n); ok && t.After(after) {
			return t, true
		}
	}
}

type Fire string

const (
	FireReminder Fire = "reminder"
	FireStart    Fire = "start"
)

// NextFire is the next moment after `now` when people have to be told
// something, and what.
func (s Schedule) NextFire(now time.Time) (time.Time, Fire, bool) {
	start, ok := s.NextStart(now)
	if !ok {
		return time.Time{}, "", false
	}
	if s.ReminderMinutes != nil {
		if at := start.Add(-time.Duration(*s.ReminderMinutes) * time.Minute); at.After(now) {
			return at, FireReminder, true
		}
	}
	return start, FireStart, true
}
