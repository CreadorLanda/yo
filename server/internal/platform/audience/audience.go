// Package audience is who something shared on a profile is for: the two lists
// its author picks, and the one definition of who sees a post. The posts module
// asks it for the post and the media module for its pictures.
package audience

import "github.com/google/uuid"

// MaxList bounds each of the two lists. One longer than this is not a choice
// someone made by hand.
const MaxList = 1000

// Lists checks "only share with" and "hide from" and drops the author and
// repeats. custom is whether it is for the first list alone, which then needs
// somebody on it and is refused otherwise. Someone on both lists is hidden: when
// the author has said both, the safer reading wins.
func Lists(author uuid.UUID, custom bool, only, hide []uuid.UUID) (allow, hidden []uuid.UUID, ok bool) {
	if len(only) > MaxList || len(hide) > MaxList || custom != (len(only) > 0) {
		return nil, nil, false
	}
	hidden = Others(author, hide)
	return Others(author, only, hidden...), hidden, true
}

// Others is in without author, without skip and without repeats.
func Others(author uuid.UUID, in []uuid.UUID, skip ...uuid.UUID) []uuid.UUID {
	seen := map[uuid.UUID]bool{uuid.Nil: true, author: true}
	for _, id := range skip {
		seen[id] = true
	}
	out := make([]uuid.UUID, 0, len(in))
	for _, id := range in {
		if !seen[id] {
			seen[id] = true
			out = append(out, id)
		}
	}
	return out
}

// Post is a boolean SQL expression: the viewer may see the post in alias (a row
// of posts). viewer is an SQL expression for a user id ("$2", "u.id").
//
// A contact is the other side of an active direct chat, the same rule stories
// use: group membership and a pending request are not a relationship. Close
// friends are the author's list as it stands now. A block in either direction
// hides everything, public included, and so does being on "hide from".
func Post(alias, viewer string) string {
	id, author, visibility := alias+".id", alias+".author_id", alias+".visibility"
	return `(
	` + author + ` = ` + viewer + `
	OR (
		NOT EXISTS (
			SELECT 1 FROM blocks b
			WHERE (b.blocker_id = ` + viewer + ` AND b.blocked_id = ` + author + `)
			   OR (b.blocker_id = ` + author + ` AND b.blocked_id = ` + viewer + `)
		)
		AND NOT EXISTS (
			SELECT 1 FROM post_audience hd
			WHERE hd.post_id = ` + id + ` AND hd.user_id = ` + viewer + ` AND hd.rule = 'hide'
		)
		AND (
			` + visibility + ` = 'public'
			OR (` + visibility + ` = 'custom' AND EXISTS (
				SELECT 1 FROM post_audience al
				WHERE al.post_id = ` + id + ` AND al.user_id = ` + viewer + ` AND al.rule = 'allow'
			))
			OR (` + visibility + ` = 'close' AND EXISTS (
				SELECT 1 FROM close_friends cf
				WHERE cf.owner_id = ` + author + ` AND cf.friend_id = ` + viewer + `
			))
			OR (` + visibility + ` = 'contacts' AND EXISTS (
				SELECT 1
				FROM chat_participants mine
				JOIN chat_participants theirs ON theirs.chat_id = mine.chat_id
				JOIN chats c ON c.id = mine.chat_id AND c.type = 'direct'
				WHERE c.status = 'active'
				  AND mine.user_id = ` + viewer + `
				  AND theirs.user_id = ` + author + `
			))
		)
	)
)`
}
