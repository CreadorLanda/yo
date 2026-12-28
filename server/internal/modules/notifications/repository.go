package notifications

import (
	"context"
	"errors"
	"fmt"
	"time"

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

func (r *Repository) UpsertDevice(
	ctx context.Context,
	userID, deviceID uuid.UUID,
	platform Platform,
	token string,
	locale string,
) (Device, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return Device{}, fmt.Errorf("begin: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	// A push token belongs to one app install, and the newest sign-in on it
	// owns it. The same phone signing in again gets a new device id, and
	// another account can sign in on it; the unique index on token refused
	// both with a 500, and the token stayed on the old row, so the phone kept
	// getting the old session's pushes and never the new one's.
	if _, err := tx.Exec(ctx, `
		DELETE FROM push_devices
		WHERE token = $1 AND NOT (user_id = $2 AND device_id = $3)
	`, token, userID, deviceID); err != nil {
		return Device{}, fmt.Errorf("free token: %w", err)
	}

	const q = `
		INSERT INTO push_devices (user_id, device_id, platform, token, locale)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (user_id, device_id) DO UPDATE
		SET token = EXCLUDED.token,
		    platform = EXCLUDED.platform,
		    locale = CASE WHEN EXCLUDED.locale = '' THEN push_devices.locale ELSE EXCLUDED.locale END,
		    updated_at = NOW()
		RETURNING id, user_id, device_id, platform, token, created_at, updated_at
	`
	var d Device
	var plat string
	if err := tx.QueryRow(ctx, q, userID, deviceID, string(platform), token, locale).Scan(
		&d.ID, &d.UserID, &d.DeviceID, &plat, &d.Token, &d.CreatedAt, &d.UpdatedAt,
	); err != nil {
		return Device{}, fmt.Errorf("upsert device: %w", err)
	}
	d.Platform = Platform(plat)
	if err := tx.Commit(ctx); err != nil {
		return Device{}, fmt.Errorf("commit: %w", err)
	}
	return d, nil
}

func (r *Repository) DeleteDevice(ctx context.Context, userID, deviceID uuid.UUID) error {
	tag, err := r.db.Exec(ctx, `
		DELETE FROM push_devices WHERE user_id = $1 AND device_id = $2
	`, userID, deviceID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

func (r *Repository) DeleteByToken(ctx context.Context, userID uuid.UUID, token string) error {
	_, err := r.db.Exec(ctx, `
		DELETE FROM push_devices WHERE user_id = $1 AND token = $2
	`, userID, token)
	return err
}

func (r *Repository) ListTokens(ctx context.Context, userID uuid.UUID) ([]string, error) {
	rows, err := r.db.Query(ctx, `
		SELECT token FROM push_devices WHERE user_id = $1
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []string
	for rows.Next() {
		var t string
		if err := rows.Scan(&t); err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, rows.Err()
}

// VoipDevice is an iPhone that can be rung with a VoIP push: its PushKit token,
// and the ordinary push token of the same device (so the banner can be skipped).
type VoipDevice struct {
	VoipToken string
	PushToken string
}

// voipOnlyToken stands in for the push token of an iPhone that has none: the
// person said no to notifications, which CallKit does not need (#810). It goes
// to no push service (see isDevToken).
func voipOnlyToken(deviceID uuid.UUID) string { return "dev-voip-" + deviceID.String() }

// SetVoipToken stores this device's PushKit token, on a row of its own when the
// device has no push token. A PushKit token belongs to one install, so the last
// sign-in on the phone takes it from any other.
func (r *Repository) SetVoipToken(ctx context.Context, userID, deviceID uuid.UUID, token string) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `
		UPDATE push_devices SET voip_token = NULL
		WHERE voip_token = $1 AND NOT (user_id = $2 AND device_id = $3)
	`, token, userID, deviceID); err != nil {
		return fmt.Errorf("free voip token: %w", err)
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO push_devices (user_id, device_id, platform, token, voip_token)
		VALUES ($1, $2, 'ios', $4, $3)
		ON CONFLICT (user_id, device_id) DO UPDATE
		SET voip_token = EXCLUDED.voip_token, updated_at = NOW()
	`, userID, deviceID, token, voipOnlyToken(deviceID)); err != nil {
		return fmt.Errorf("save voip token: %w", err)
	}
	return tx.Commit(ctx)
}

// ListVoipDevices returns the user's iPhones that have a PushKit token.
func (r *Repository) ListVoipDevices(ctx context.Context, userID uuid.UUID) ([]VoipDevice, error) {
	rows, err := r.db.Query(ctx, `
		SELECT voip_token, token FROM push_devices
		WHERE user_id = $1 AND platform = 'ios' AND voip_token IS NOT NULL AND voip_token <> ''
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []VoipDevice
	for rows.Next() {
		var d VoipDevice
		if err := rows.Scan(&d.VoipToken, &d.PushToken); err != nil {
			return nil, err
		}
		out = append(out, d)
	}
	return out, rows.Err()
}

// ClearVoipToken forgets a PushKit token Apple says is dead.
func (r *Repository) ClearVoipToken(ctx context.Context, userID uuid.UUID, token string) error {
	_, err := r.db.Exec(ctx, `UPDATE push_devices SET voip_token = NULL WHERE user_id = $1 AND voip_token = $2`, userID, token)
	return err
}

// ListIOSTokens is the subset of a user's tokens that belong to iPhones.
func (r *Repository) ListIOSTokens(ctx context.Context, userID uuid.UUID) (map[string]bool, error) {
	rows, err := r.db.Query(ctx, `SELECT token FROM push_devices WHERE user_id = $1 AND platform = 'ios'`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[string]bool{}
	for rows.Next() {
		var t string
		if err := rows.Scan(&t); err != nil {
			return nil, err
		}
		out[t] = true
	}
	return out, rows.Err()
}

// prefsCols reads a pause that is over as none, by the database's clock.
const prefsCols = `user_id, messages, groups, calls, stories, lives, channels, games,
	CASE WHEN paused_until > NOW() THEN paused_until END`

func scanPrefs(row pgx.Row) (Prefs, error) {
	var p Prefs
	err := row.Scan(&p.UserID, &p.Messages, &p.Groups, &p.Calls, &p.Stories, &p.Lives, &p.Channels, &p.Games, &p.PausedUntil)
	if p.PausedUntil != nil {
		utc := p.PausedUntil.UTC()
		p.PausedUntil = &utc
	}
	return p, err
}

func (r *Repository) GetPrefs(ctx context.Context, userID uuid.UUID) (Prefs, error) {
	p, err := scanPrefs(r.db.QueryRow(ctx, `SELECT `+prefsCols+` FROM notification_prefs WHERE user_id = $1`, userID))
	if err != nil {
		return Prefs{}, err
	}
	return p, nil
}

// UpsertPrefs saves the switches. A pause is left as it is: see SetPause.
func (r *Repository) UpsertPrefs(ctx context.Context, p Prefs) (Prefs, error) {
	const q = `
		INSERT INTO notification_prefs (user_id, messages, groups, calls, stories, lives, channels, games, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
		ON CONFLICT (user_id) DO UPDATE
		SET messages = EXCLUDED.messages,
		    groups = EXCLUDED.groups,
		    calls = EXCLUDED.calls,
		    stories = EXCLUDED.stories,
		    lives = EXCLUDED.lives,
		    channels = EXCLUDED.channels,
		    games = EXCLUDED.games,
		    updated_at = NOW()
		RETURNING ` + prefsCols
	return scanPrefs(r.db.QueryRow(ctx, q, p.UserID, p.Messages, p.Groups, p.Calls, p.Stories, p.Lives, p.Channels, p.Games))
}

// SetPause pauses every notification for some seconds from now, or ends the
// pause with 0. The row must exist: see EnsurePrefs.
func (r *Repository) SetPause(ctx context.Context, userID uuid.UUID, seconds int) (Prefs, error) {
	return scanPrefs(r.db.QueryRow(ctx, `
		UPDATE notification_prefs
		SET paused_until = CASE WHEN $2::int > 0 THEN NOW() + make_interval(secs => $2::int) END,
		    updated_at = NOW()
		WHERE user_id = $1
		RETURNING `+prefsCols, userID, seconds))
}

// EnsurePrefs returns prefs, creating defaults if missing.
func (r *Repository) EnsurePrefs(ctx context.Context, userID uuid.UUID) (Prefs, error) {
	p, err := r.GetPrefs(ctx, userID)
	if err == nil {
		return p, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return Prefs{}, err
	}
	return r.UpsertPrefs(ctx, Prefs{
		UserID:   userID,
		Messages: true,
		Groups:   true,
		Calls:    true,
		Stories:  true,
		Lives:    true,
		Channels: true,
		Games:    true,
	})
}

var _ = time.Now

// UserLocale is the language of the person's most recently registered app
// that said one, or "" when none did.
func (r *Repository) UserLocale(ctx context.Context, userID uuid.UUID) (string, error) {
	var locale string
	err := r.db.QueryRow(ctx, `
		SELECT locale FROM push_devices
		WHERE user_id = $1 AND locale <> ''
		ORDER BY updated_at DESC
		LIMIT 1
	`, userID).Scan(&locale)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	return locale, err
}
