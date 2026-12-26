package activityfeed

import "github.com/google/uuid"

// Member makes an item one person's part of an entry many people share: one
// per person told, kind and story or post ("Ana and 30 others reacted to your story").
type Member struct {
	// Key tells people apart, so each counts once. For someone anonymous it is
	// [StandIn], never their account.
	Key uuid.UUID
	// Once: only their first time is news. Someone who changes their reaction,
	// or takes it back and reacts again, corrects the entry and nothing buzzes.
	Once bool
	// Quiet corrects what someone already in the entry left, and is never news.
	Quiet bool
	// Gone takes them out.
	Gone bool
}

// StandIn is a key for someone anonymous in one place: the same each time
// there, and different from their account and from their key anywhere else.
func StandIn(place, person uuid.UUID) uuid.UUID {
	return uuid.NewSHA1(place, person[:])
}
