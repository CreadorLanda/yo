package keys

import (
	"bytes"
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// OneTimePreKeyRow is the persistence-level shape, with raw bytes already
// decoded from the wire-format base64.
type OneTimePreKeyRow struct {
	KeyID     int
	PublicKey []byte
}

// SignedPreKeyRow is the persistence-level shape of a signed pre-key.
type SignedPreKeyRow struct {
	KeyID     int
	PublicKey []byte
	Signature []byte
}

// SaveKeys writes what a device published, all or nothing. The identity and
// the signed pre-key replace the stored copy; one-time keys are added, and one
// whose (user, device, key_id) is already there is left alone. Returns how many
// one-time keys the device has left.
//
// A different identity means the device started over: a reinstalled iPhone
// keeps its install id, so it is the same device row, but the private halves of
// everything it published before are gone. Those keys are deleted, or a peer
// would be handed one and send a first message that phone can never open.
//
// Reports whether that happened, or the phone is a new one, and in which groups it
// matters. Those go on to another key epoch, in the same transaction. In the old
// one everybody holds a key of theirs already, and takes no other: what they write
// from the new phone would stay sealed for all of them until somebody came or
// left (#812). A bot that does not read everything holds no key of a group, and
// changes nothing there.
func (r *Repository) SaveKeys(ctx context.Context, userID, deviceID uuid.UUID, identity []byte, signed SignedPreKeyRow, oneTime []OneTimePreKeyRow) (int, Another, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, Another{}, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck // best-effort on commit-path failure

	var stored []byte
	err = tx.QueryRow(ctx, `
		SELECT public_key FROM identity_keys
		WHERE user_id = $1 AND device_id = $2
		FOR UPDATE
	`, userID, deviceID).Scan(&stored)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return 0, Another{}, fmt.Errorf("read identity: %w", err)
	}
	var another Another
	another.Phone = !samePerson(stored, identity)
	if err == nil && !bytes.Equal(stored, identity) {
		for _, q := range []string{
			`DELETE FROM one_time_pre_keys WHERE user_id = $1 AND device_id = $2`,
			`DELETE FROM signed_pre_keys WHERE user_id = $1 AND device_id = $2`,
		} {
			if _, err := tx.Exec(ctx, q, userID, deviceID); err != nil {
				return 0, Another{}, fmt.Errorf("drop keys of the old identity: %w", err)
			}
		}
	}

	if _, err := tx.Exec(ctx, `
		INSERT INTO identity_keys (user_id, device_id, public_key)
		VALUES ($1, $2, $3)
		ON CONFLICT (user_id, device_id) DO UPDATE
		   SET public_key = EXCLUDED.public_key, updated_at = NOW()
	`, userID, deviceID, identity); err != nil {
		return 0, Another{}, fmt.Errorf("upsert identity: %w", err)
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO signed_pre_keys (user_id, device_id, key_id, public_key, signature)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (user_id, device_id, key_id) DO UPDATE
		   SET public_key = EXCLUDED.public_key, signature = EXCLUDED.signature
	`, userID, deviceID, signed.KeyID, signed.PublicKey, signed.Signature); err != nil {
		return 0, Another{}, fmt.Errorf("upsert signed pre-key: %w", err)
	}
	for _, k := range oneTime {
		if _, err := tx.Exec(ctx, `
			INSERT INTO one_time_pre_keys (user_id, device_id, key_id, public_key)
			VALUES ($1, $2, $3, $4)
			ON CONFLICT (user_id, device_id, key_id) DO NOTHING
		`, userID, deviceID, k.KeyID, k.PublicKey); err != nil {
			return 0, Another{}, fmt.Errorf("insert one-time key: %w", err)
		}
	}

	if another.Phone {
		// In order, so that two people doing this at once wait for each other
		// instead of each holding a group that the other wants.
		rows, err := tx.Query(ctx, `
			UPDATE chats SET key_epoch = key_epoch + 1 WHERE id IN (
				SELECT c.id FROM chats c
				JOIN chat_participants p ON p.chat_id = c.id AND p.user_id = $1
				JOIN users u ON u.id = p.user_id
				WHERE c.type = 'group'
				  AND (u.kind <> 'bot' OR EXISTS (
					SELECT 1 FROM bot_installations i
					WHERE i.chat_id = c.id AND i.bot_id = u.id AND 'messages.read.all' = ANY(i.scopes)
				  ))
				ORDER BY c.id
				FOR UPDATE OF c
			)
			RETURNING id
		`, userID)
		if err != nil {
			return 0, another, fmt.Errorf("new epoch for the groups: %w", err)
		}
		if another.Groups, err = pgx.CollectRows(rows, pgx.RowTo[uuid.UUID]); err != nil {
			return 0, another, fmt.Errorf("new epoch for the groups: %w", err)
		}
	}

	var n int
	if err := tx.QueryRow(ctx,
		`SELECT COUNT(*) FROM one_time_pre_keys WHERE user_id=$1 AND device_id=$2`,
		userID, deviceID,
	).Scan(&n); err != nil {
		return 0, Another{}, fmt.Errorf("count one-time keys: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, Another{}, err
	}
	return n, another, nil
}

// Another says that keys were published by a phone that was not known.
type Another struct {
	Phone bool
	// Groups are the ones that went on to another epoch.
	Groups []uuid.UUID
}

// IsAnother is whether these keys would be another phone's, before they are saved.
func (r *Repository) IsAnother(ctx context.Context, userID, deviceID uuid.UUID, identity []byte) (bool, error) {
	var stored []byte
	err := r.db.QueryRow(ctx, `SELECT public_key FROM identity_keys WHERE user_id = $1 AND device_id = $2`, userID, deviceID).Scan(&stored)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return false, fmt.Errorf("read identity: %w", err)
	}
	return !samePerson(stored, identity), nil
}

// PeopleOf is who is in each of these groups, without the bots.
func (r *Repository) PeopleOf(ctx context.Context, groups []uuid.UUID) (map[uuid.UUID][]uuid.UUID, error) {
	text := make([]string, len(groups))
	for i, id := range groups {
		text[i] = id.String()
	}
	rows, err := r.db.Query(ctx, `
		SELECT p.chat_id, p.user_id FROM chat_participants p
		JOIN users u ON u.id = p.user_id AND u.kind <> 'bot'
		WHERE p.chat_id = ANY($1::text[]::uuid[])
	`, text)
	if err != nil {
		return nil, fmt.Errorf("people of groups: %w", err)
	}
	out := map[uuid.UUID][]uuid.UUID{}
	var group, user uuid.UUID
	_, err = pgx.ForEachRow(rows, []any{&group, &user}, func() error {
		out[group] = append(out[group], user)
		return nil
	})
	return out, err
}

// samePerson is whether two published identities have the same X25519 half. An app
// that begins to sign its keys adds the other half (#760), and is no other phone.
func samePerson(a, b []byte) bool {
	return len(a) >= x25519Bytes && len(b) >= x25519Bytes && bytes.Equal(a[:x25519Bytes], b[:x25519Bytes])
}

// Peers is everybody who is in a chat with this person, but for blocks.
func (r *Repository) Peers(ctx context.Context, userID uuid.UUID) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, `
		SELECT DISTINCT o.user_id FROM chat_participants me
		JOIN chats c ON c.id = me.chat_id AND c.status IN ('active', 'pending')
		JOIN chat_participants o ON o.chat_id = me.chat_id AND o.user_id <> me.user_id
		WHERE me.user_id = $1
		  AND NOT EXISTS (
			SELECT 1 FROM blocks b
			WHERE (b.blocker_id = $1 AND b.blocked_id = o.user_id) OR (b.blocker_id = o.user_id AND b.blocked_id = $1)
		  )
	`, userID)
	if err != nil {
		return nil, fmt.Errorf("peers: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[uuid.UUID])
}

// IdentityRow is what somebody publishes now.
type IdentityRow struct {
	UserID   uuid.UUID
	Identity []byte
}

// FetchIdentities is FetchIdentity for many people at once, by the same rule: only
// those who are in a chat with the caller, and never across a block. The others
// are simply not in the answer.
func (r *Repository) FetchIdentities(ctx context.Context, caller uuid.UUID, ids []uuid.UUID) ([]IdentityRow, error) {
	text := make([]string, len(ids))
	for i, id := range ids {
		text[i] = id.String()
	}
	rows, err := r.db.Query(ctx, `
		SELECT DISTINCT ON (ik.user_id) ik.user_id, ik.public_key
		FROM identity_keys ik
		JOIN devices d ON d.id = ik.device_id
		WHERE ik.user_id = ANY($2::text[]::uuid[])
		  AND EXISTS (
			SELECT 1 FROM chat_participants a
			JOIN chat_participants b ON b.chat_id = a.chat_id AND b.user_id = ik.user_id
			JOIN chats c ON c.id = a.chat_id AND c.status IN ('active', 'pending')
			WHERE a.user_id = $1
		  )
		  AND NOT EXISTS (
			SELECT 1 FROM blocks b
			WHERE (b.blocker_id = $1 AND b.blocked_id = ik.user_id) OR (b.blocker_id = ik.user_id AND b.blocked_id = $1)
		  )
		ORDER BY ik.user_id, d.last_seen_at DESC
	`, caller, text)
	if err != nil {
		return nil, fmt.Errorf("identities: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[IdentityRow])
}

func (r *Repository) CountOneTime(ctx context.Context, userID, deviceID uuid.UUID) (int, error) {
	var n int
	err := r.db.QueryRow(ctx,
		`SELECT COUNT(*) FROM one_time_pre_keys WHERE user_id=$1 AND device_id=$2`,
		userID, deviceID,
	).Scan(&n)
	return n, err
}

// BundleRow is the joined bundle payload, in raw bytes. The service wraps
// it for the wire. HasOTK = false means the OTK pool was empty and the
// recipient must fall back to a signed-pre-key-only session.
type BundleRow struct {
	UserID, DeviceID uuid.UUID
	Identity         []byte
	SignedKeyID      int
	SignedPub        []byte
	SignedSig        []byte
	HasOTK           bool
	OTKID            int
	OTKPub           []byte
}

// FetchBundle picks the recipient's most-recently-seen device that has a
// published identity, returns the latest signed pre-key, and consumes one
// OTK atomically (DELETE … RETURNING inside a transaction). FOR UPDATE
// SKIP LOCKED lets concurrent fetchers each grab a distinct OTK instead
// of serialising.
//
// The share lock on the identity waits for a [SaveKeys] in progress, so the
// bundle never mixes the keys of two identities.
//
// spare leaves the one-time keys alone, as if there were none.
func (r *Repository) FetchBundle(ctx context.Context, userID uuid.UUID, spare bool) (*BundleRow, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	var row BundleRow
	row.UserID = userID

	if err := tx.QueryRow(ctx, `
		SELECT ik.device_id, ik.public_key
		FROM identity_keys ik
		JOIN devices d ON d.id = ik.device_id
		WHERE ik.user_id = $1
		ORDER BY d.last_seen_at DESC
		LIMIT 1
		FOR SHARE OF ik
	`, userID).Scan(&row.DeviceID, &row.Identity); err != nil {
		return nil, err
	}

	if err := tx.QueryRow(ctx, `
		SELECT key_id, public_key, signature
		FROM signed_pre_keys
		WHERE user_id = $1 AND device_id = $2
		ORDER BY created_at DESC
		LIMIT 1
	`, userID, row.DeviceID).Scan(&row.SignedKeyID, &row.SignedPub, &row.SignedSig); err != nil {
		return nil, err
	}

	if spare {
		return &row, tx.Commit(ctx)
	}
	err = tx.QueryRow(ctx, `
		DELETE FROM one_time_pre_keys
		WHERE id = (
			SELECT id FROM one_time_pre_keys
			WHERE user_id = $1 AND device_id = $2
			ORDER BY id ASC
			LIMIT 1
			FOR UPDATE SKIP LOCKED
		)
		RETURNING key_id, public_key
	`, userID, row.DeviceID).Scan(&row.OTKID, &row.OTKPub)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		row.HasOTK = false
	case err != nil:
		return nil, err
	default:
		row.HasOTK = true
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &row, nil
}

// IsNoRows mirrors the helper in other modules — keeps pgx out of callers.
func IsNoRows(err error) bool { return err != nil && errors.Is(err, pgx.ErrNoRows) }

// BlockedEitherWay reports whether either user has blocked the other.
// Read from the blocks table directly: modules do not import each other's
// repositories, and a join is not a dependency.
func (r *Repository) BlockedEitherWay(ctx context.Context, a, b uuid.UUID) (bool, error) {
	var exists bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM blocks
			WHERE (blocker_id = $1 AND blocked_id = $2)
			   OR (blocker_id = $2 AND blocked_id = $1)
		)
	`, a, b).Scan(&exists)
	if err != nil {
		return false, fmt.Errorf("blocked either way: %w", err)
	}
	return exists, nil
}

// SharesChat reports whether the two users are in a chat together, direct
// or group, pending or active. Pending is included so the first encrypted
// message of a request can still fetch keys. A blocked chat status does
// not count.
func (r *Repository) SharesChat(ctx context.Context, a, b uuid.UUID) (bool, error) {
	var exists bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM chat_participants pa
			JOIN chat_participants pb ON pb.chat_id = pa.chat_id
			JOIN chats c ON c.id = pa.chat_id
			WHERE pa.user_id = $1 AND pb.user_id = $2
			  AND c.status IN ('active', 'pending')
		)
	`, a, b).Scan(&exists)
	if err != nil {
		return false, fmt.Errorf("shares chat: %w", err)
	}
	return exists, nil
}

// FetchIdentity returns just the current identity key for a user's most
// recently seen device.
//
// Deliberately separate from FetchBundle: that one consumes a one-time
// pre-key as a side effect, so it cannot be used to answer "is this peer
// still the same identity?". Callers ask that on every chat open, and
// burning an OTK each time would drain the reservoir in a day.
func (r *Repository) FetchIdentity(ctx context.Context, userID uuid.UUID) (uuid.UUID, []byte, error) {
	var deviceID uuid.UUID
	var identity []byte
	err := r.db.QueryRow(ctx, `
		SELECT ik.device_id, ik.public_key
		FROM identity_keys ik
		JOIN devices d ON d.id = ik.device_id
		WHERE ik.user_id = $1
		ORDER BY d.last_seen_at DESC
		LIMIT 1
	`, userID).Scan(&deviceID, &identity)
	return deviceID, identity, err
}
