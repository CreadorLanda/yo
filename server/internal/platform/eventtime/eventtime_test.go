package eventtime

import (
	"testing"
	"time"
)

func at(s string) time.Time {
	t, err := time.Parse(time.RFC3339, s)
	if err != nil {
		panic(err)
	}
	return t
}

func mins(n int) *int { return &n }

func sched(start, end, zone string, r Repeat) Schedule {
	return Schedule{StartsAt: at(start), EndsAt: at(end), TimeZone: zone, Repeat: r}
}

func TestAWeeklyMeetingKeepsItsHourWhenTheClocksChange(t *testing.T) {
	// 18:00 in Lisbon: 18:00 UTC in winter, 17:00 UTC from 28 March 2027.
	s := sched("2027-03-23T18:00:00Z", "2027-03-23T19:00:00Z", "Europe/Lisbon", Weekly)
	next, ok := s.NextStart(at("2027-03-23T18:00:00Z"))
	if !ok || !next.Equal(at("2027-03-30T17:00:00Z")) {
		t.Fatalf("next = %v %v", next, ok)
	}
	// Years later it still lands on the hour and the weekday.
	next, _ = s.NextStart(at("2031-12-01T00:00:00Z"))
	if !next.Equal(at("2031-12-02T18:00:00Z")) {
		t.Fatalf("years later = %v", next)
	}
}

func TestDailyAndMonthly(t *testing.T) {
	d := sched("2027-01-01T09:00:00Z", "2027-01-01T10:00:00Z", "Africa/Luanda", Daily)
	if next, _ := d.NextStart(at("2027-05-10T08:59:59Z")); !next.Equal(at("2027-05-10T09:00:00Z")) {
		t.Fatalf("daily = %v", next)
	}
	if next, _ := d.NextStart(at("2027-05-10T09:00:00Z")); !next.Equal(at("2027-05-11T09:00:00Z")) {
		t.Fatalf("daily, at the start itself = %v", next)
	}
	// The 31st: February has none, so the next is in March.
	m := sched("2027-01-31T12:00:00Z", "2027-01-31T13:00:00Z", "UTC", Monthly)
	if next, _ := m.NextStart(at("2027-01-31T12:00:00Z")); !next.Equal(at("2027-03-31T12:00:00Z")) {
		t.Fatalf("monthly = %v", next)
	}
}

func TestOnceHappensOnce(t *testing.T) {
	s := sched("2027-01-01T09:00:00Z", "2027-01-01T10:00:00Z", "UTC", Once)
	if _, ok := s.NextStart(at("2027-01-01T09:00:00Z")); ok {
		t.Fatal("an event that does not repeat came round again")
	}
}

func TestNextFire(t *testing.T) {
	s := sched("2027-01-01T09:00:00Z", "2027-01-01T10:00:00Z", "UTC", Daily)
	s.ReminderMinutes = mins(30)
	for _, c := range []struct {
		now, want string
		kind      Fire
	}{
		{"2027-01-01T08:00:00Z", "2027-01-01T08:30:00Z", FireReminder},
		{"2027-01-01T08:30:00Z", "2027-01-01T09:00:00Z", FireStart},
		// Created too late for its reminder: only the start is left.
		{"2027-01-01T08:45:00Z", "2027-01-01T09:00:00Z", FireStart},
		{"2027-01-01T09:00:00Z", "2027-01-02T08:30:00Z", FireReminder},
	} {
		got, kind, ok := s.NextFire(at(c.now))
		if !ok || !got.Equal(at(c.want)) || kind != c.kind {
			t.Errorf("NextFire(%s) = %v %s %v, want %s %s", c.now, got, kind, ok, c.want, c.kind)
		}
	}
}

func TestValidate(t *testing.T) {
	now := at("2027-01-01T00:00:00Z")
	good := sched("2027-01-02T09:00:00Z", "2027-01-02T10:00:00Z", "Africa/Luanda", Weekly)
	if err := good.Validate(now); err != nil {
		t.Fatalf("good one refused: %v", err)
	}
	// Shorter than the repeat, so every start gets its reminder.
	for _, c := range []struct {
		r Repeat
		m int
	}{{Weekly, 24 * 60}, {Daily, 60}, {Once, 7 * 24 * 60}} {
		s := good
		s.Repeat, s.ReminderMinutes = c.r, mins(c.m)
		if err := s.Validate(now); err != nil {
			t.Errorf("%s with %d min refused: %v", c.r, c.m, err)
		}
	}
	for name, change := range map[string]func(*Schedule){
		"ends before it starts":      func(s *Schedule) { s.EndsAt = s.StartsAt },
		"unknown zone":               func(s *Schedule) { s.TimeZone = "Mars/Olympus" },
		"no zone":                    func(s *Schedule) { s.TimeZone = "" },
		"the server's own zone":      func(s *Schedule) { s.TimeZone = "Local" },
		"unknown repeat":             func(s *Schedule) { s.Repeat = "hourly" },
		"longer than its step":       func(s *Schedule) { s.EndsAt = s.StartsAt.Add(8 * 24 * time.Hour) },
		"no time":                    func(s *Schedule) { s.StartsAt, s.EndsAt = time.Time{}, time.Time{}.Add(time.Hour) },
		"a century away":             func(s *Schedule) { s.StartsAt = at("2127-01-01T00:00:00Z"); s.EndsAt = s.StartsAt.Add(time.Hour) },
		"reminder of zero":           func(s *Schedule) { s.ReminderMinutes = mins(0) },
		"reminder of a month":        func(s *Schedule) { s.ReminderMinutes = mins(43200) },
		"reminder of a week, weekly": func(s *Schedule) { s.ReminderMinutes = mins(7 * 24 * 60) },
		"reminder of a day, daily": func(s *Schedule) {
			s.Repeat, s.ReminderMinutes = Daily, mins(24*60)
		},
	} {
		s := good
		change(&s)
		if s.Validate(now) == nil {
			t.Errorf("%s: accepted", name)
		}
	}
}
