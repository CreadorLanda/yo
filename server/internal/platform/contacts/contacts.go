// Package contacts is the one definition of "who may see whose photo" (#626).
//
// The profile, search, the chat list, group members, messages and the file
// itself each used to decide for themselves, so the same person had a photo on
// one screen and none on another. Everything that returns an avatar, or checks
// access to its file, builds its SQL from here.
//
// A contact is someone you share an *active* chat with, direct or group, with
// no block either way. A pending or blocked chat does not count: someone who
// has only written to you, or whom you blocked, is not yet a contact.
package contacts

// SharesActiveChat is a boolean SQL expression: the two users are in a chat
// together that is active, and neither has blocked the other. subject and
// viewer are SQL expressions for a user id ("u.id", "$1").
func SharesActiveChat(subject, viewer string) string {
	return `EXISTS (
		SELECT 1 FROM chat_participants cs
		JOIN chat_participants cv ON cv.chat_id = cs.chat_id
		JOIN chats cc ON cc.id = cs.chat_id
		WHERE cs.user_id = ` + subject + ` AND cv.user_id = ` + viewer + `
		  AND cc.status = 'active'
		  AND NOT EXISTS (
		    SELECT 1 FROM blocks bl
		    WHERE (bl.blocker_id = ` + subject + ` AND bl.blocked_id = ` + viewer + `)
		       OR (bl.blocker_id = ` + viewer + ` AND bl.blocked_id = ` + subject + `)
		  )
	)`
}

// CanSeePhoto is a boolean SQL expression: the viewer may see the photo of the
// user in alias (a row of users). Your own photo is always yours to see.
func CanSeePhoto(alias, viewer string) string {
	return `(` + alias + `.id = ` + viewer + `
		OR ` + alias + `.photo_visibility = 'everyone'
		OR (` + alias + `.photo_visibility = 'contacts' AND ` + SharesActiveChat(alias+`.id`, viewer) + `))`
}

// CanAddToGroup is a boolean SQL expression: actor may put the user in alias
// in a group, by that user's group_add_policy. Joining by an invite link is the
// person's own act and does not go through here.
func CanAddToGroup(alias, actor string) string {
	return `(` + alias + `.group_add_policy = 'everyone'
		OR (` + alias + `.group_add_policy = 'contacts' AND ` + SharesActiveChat(alias+`.id`, actor) + `))`
}

// Avatar is the SQL for the avatar column of the user in alias, empty when the
// viewer may not see it.
func Avatar(alias, viewer string) string {
	return `CASE WHEN ` + CanSeePhoto(alias, viewer) + ` THEN COALESCE(` + alias + `.avatar_uri, '') ELSE '' END`
}

// PublicAvatar is for an event sent to several people at once, where there is
// no single viewer: only a photo anyone may see goes out.
func PublicAvatar(alias string) string {
	return `CASE WHEN ` + alias + `.photo_visibility = 'everyone' THEN COALESCE(` + alias + `.avatar_uri, '') ELSE '' END`
}
