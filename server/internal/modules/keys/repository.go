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
func (r *Repository) SaveKeys(ctx context.Context, userID, deviceID uuid.UUID, identity []byte, signed SignedPreKeyRow, oneTime []OneTimePreKeyRow) (int, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx) //nolint:errcheck // best-effort on commit-path failure

	var stored []byte
	err = tx.QueryRow(ctx, `
		SELECT public_key FROM identity_keys
		WHERE user_id = $1 AND device_id = $2
		FOR UPDATE
	`, userID, deviceID).Scan(&stored)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return 0, fmt.Errorf("read identity: %w", err)
	}
	if err == nil && !bytes.Equal(stored, identity) {
		for _, q := range []string{
			`DELETE FROM one_time_pre_keys WHERE user_id = $1 AND device_id = $2`,
			`DELETE FROM signed_pre_keys WHERE user_id = $1 AND device_id = $2`,
		} {
			if _, err := tx.Exec(ctx, q, userID, deviceID); err != nil {
				return 0, fmt.Errorf("drop keys of the old identity: %w", err)
			}
		}
	}

	if _, err := tx.Exec(ctx, `
		INSERT INTO identity_keys (user_id, device_id, public_key)
		VALUES ($1, $2, $3)
		ON CONFLICT (user_id, device_id) DO UPDATE
		   SET public_key = EXCLUDED.public_key, updated_at = NOW()
	`, userID, deviceID, identity); err != nil {
		return 0, fmt.Errorf("upsert identity: %w", err)
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO signed_pre_keys (user_id, device_id, key_id, public_key, signature)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (user_id, device_id, key_id) DO UPDATE
		   SET public_key = EXCLUDED.public_key, signature = EXCLUDED.signature
	`, userID, deviceID, signed.KeyID, signed.PublicKey, signed.Signature); err != nil {
		return 0, fmt.Errorf("upsert signed pre-key: %w", err)
	}
	for _, k := range oneTime {
		if _, err := tx.Exec(ctx, `
			INSERT INTO one_time_pre_keys (user_id, device_id, key_id, public_key)
			VALUES ($1, $2, $3, $4)
			ON CONFLICT (user_id, device_id, key_id) DO NOTHING
		`, userID, deviceID, k.KeyID, k.PublicKey); err != nil {
			return 0, fmt.Errorf("insert one-time key: %w", err)
		}
	}

	var n int
	if err := tx.QueryRow(ctx,
		`SELECT COUNT(*) FROM one_time_pre_keys WHERE user_id=$1 AND device_id=$2`,
		userID, deviceID,
	).Scan(&n); err != nil {
		return 0, fmt.Errorf("count one-time keys: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, err
	}
	return n, nil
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
