package keys

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"

	"github.com/CreadorLanda/zwosocial/server/internal/middleware"
	"github.com/CreadorLanda/zwosocial/server/internal/modules/users"
)

// Sentinel errors. The controller maps these to HTTP statuses.
var (
	ErrNoBundle       = errors.New("bundle_unavailable")
	ErrInvalidPayload = errors.New("invalid_payload")
	ErrUserNotFound   = errors.New("user_not_found")
	ErrTooManyPhones  = errors.New("rate_limited")
)

type Service struct {
	repo  *Repository
	users *users.Repository
	hub   Broadcaster
	// changes counts the other phones of each person.
	changes *middleware.KeysFetchLimiter
}

// Broadcaster reaches people over the websocket. The hub is one.
type Broadcaster interface {
	PublishJSON(userIDs []uuid.UUID, typ, chatID string, payload any)
}

// WithBroadcaster tells the people of somebody's chats when their keys are others.
// Without it they find out by asking.
func (s *Service) WithBroadcaster(b Broadcaster) *Service {
	s.hub = b
	return s
}

func NewService(repo *Repository, usersRepo *users.Repository) *Service {
	return &Service{repo: repo, users: usersRepo, changes: middleware.NewIdentityChangeLimiter(nil)}
}

// WithChangeLimiter shares the count of other phones with the other processes.
func (s *Service) WithChangeLimiter(l *middleware.KeysFetchLimiter) *Service {
	s.changes = l
	return s
}

// Upload writes the device's published key material. OTKs are appended
// (UNIQUE de-dupes on key_id), unless the identity changed: see SaveKeys.
func (s *Service) Upload(ctx context.Context, userID, deviceID uuid.UUID, in UploadRequest) (UploadResponse, error) {
	identity, err := decode(in.IdentityKey)
	if err != nil {
		return UploadResponse{}, ErrInvalidPayload
	}
	spkPub, err := decode(in.SignedPreKey.PublicKey)
	if err != nil {
		return UploadResponse{}, ErrInvalidPayload
	}
	spkSig, err := decode(in.SignedPreKey.Signature)
	if err != nil {
		return UploadResponse{}, ErrInvalidPayload
	}
	rows := make([]OneTimePreKeyRow, 0, len(in.OneTimeKeys))
	for _, k := range in.OneTimeKeys {
		b, err := decode(k.PublicKey)
		if err != nil {
			return UploadResponse{}, ErrInvalidPayload
		}
		rows = append(rows, OneTimePreKeyRow{KeyID: k.KeyID, PublicKey: b})
	}

	signed := SignedPreKeyRow{KeyID: in.SignedPreKey.KeyID, PublicKey: spkPub, Signature: spkSig}
	// Each other phone puts all the groups of this person in another epoch, and
	// everybody in them makes a key again. Done over and over it would leave nobody
	// time to write.
	if s.changes != nil {
		another, err := s.repo.IsAnother(ctx, userID, deviceID, identity)
		if err != nil {
			return UploadResponse{}, err
		}
		if another {
			if over, _ := s.changes.Check(ctx, userID, "", false); over {
				return UploadResponse{}, ErrTooManyPhones
			}
		}
	}
	n, another, err := s.repo.SaveKeys(ctx, userID, deviceID, identity, signed, rows)
	if err != nil {
		return UploadResponse{}, fmt.Errorf("save keys: %w", err)
	}
	if another.Phone && s.hub != nil {
		// What is sealed for them from now on has to be for the new phone. Whoever
		// is not told asks before they write, so a failure here loses nothing.
		if peers, err := s.repo.Peers(ctx, userID); err != nil {
			log.Warn().Err(err).Msg("keys: nobody told of somebody's new keys")
		} else if len(peers) > 0 {
			s.hub.PublishJSON(peers, "keys.changed", "", map[string]string{"user_id": userID.String()})
		}
		// An app from before knows nothing of `keys.changed`, and this makes it look
		// at the epoch again in the group that is open.
		if people, err := s.repo.PeopleOf(ctx, another.Groups); err != nil {
			log.Warn().Err(err).Msg("keys: groups not told of their new epoch")
		} else {
			for group, ids := range people {
				s.hub.PublishJSON(ids, "group.members.changed", group.String(), map[string]string{"group_id": group.String()})
			}
		}
	}
	return UploadResponse{OneTimeRemaining: n}, nil
}

// BundleByUsername resolves a handle to a user the caller is allowed to
// look up, then returns their most-recent-device bundle. Authorization
// runs before FetchBundle so a denied request consumes no one-time key.
//
// spare, asked only once the request is allowed, says that the bundle is to go
// without a one-time key, as it does when there are none left. Nil never spares.
func (s *Service) BundleByUsername(ctx context.Context, callerID uuid.UUID, username string, spare func(username string) bool) (*Bundle, error) {
	u, err := s.peerForLookup(ctx, callerID, username)
	if err != nil {
		return nil, err
	}
	return s.bundleFor(ctx, u.ID, spare != nil && spare(u.Username))
}

// SharesChatWith reports whether the caller is in a chat with whoever has this
// handle. It only chooses a ceiling, so when it cannot tell it says no.
func (s *Service) SharesChatWith(ctx context.Context, callerID uuid.UUID, username string) bool {
	u, err := s.users.ByUsername(ctx, username)
	if err != nil {
		return false
	}
	shared, err := s.repo.SharesChat(ctx, callerID, u.ID)
	return err == nil && shared
}

// peerForLookup resolves a handle and applies the keys/identity privacy
// rule. Unknown, private, and blocked all return ErrUserNotFound so the
// HTTP mapping can collapse them with a missing bundle.
//
// Allowed when the caller is the target, the target's username is public,
// or the two share a chat (direct or group, pending or active). A block
// in either direction wins over a public username or a shared chat.
func (s *Service) peerForLookup(ctx context.Context, callerID uuid.UUID, username string) (*users.User, error) {
	u, err := s.users.ByUsername(ctx, username)
	if err != nil {
		if users.IsNoRows(err) {
			return nil, ErrUserNotFound
		}
		return nil, err
	}
	ok, err := s.mayFetchPeer(ctx, callerID, u)
	if err != nil {
		return nil, err
	}
	if !ok {
		return nil, ErrUserNotFound
	}
	return u, nil
}

func (s *Service) mayFetchPeer(ctx context.Context, callerID uuid.UUID, target *users.User) (bool, error) {
	if callerID == target.ID {
		return true, nil
	}
	blocked, err := s.repo.BlockedEitherWay(ctx, callerID, target.ID)
	if err != nil {
		return false, err
	}
	if blocked {
		return false, nil
	}
	if target.UsernamePublic {
		return true, nil
	}
	shared, err := s.repo.SharesChat(ctx, callerID, target.ID)
	if err != nil {
		return false, err
	}
	return shared, nil
}

func (s *Service) bundleFor(ctx context.Context, userID uuid.UUID, spare bool) (*Bundle, error) {
	row, err := s.repo.FetchBundle(ctx, userID, spare)
	if err != nil {
		if IsNoRows(err) {
			return nil, ErrNoBundle
		}
		return nil, fmt.Errorf("fetch bundle: %w", err)
	}
	b := &Bundle{
		UserID:      row.UserID.String(),
		DeviceID:    row.DeviceID.String(),
		IdentityKey: encode(row.Identity),
		SignedPreKey: SignedPreKey{
			KeyID:     row.SignedKeyID,
			PublicKey: encode(row.SignedPub),
			Signature: encode(row.SignedSig),
		},
	}
	if row.HasOTK {
		b.OneTimePreKey = &OneTimePreKey{
			KeyID:     row.OTKID,
			PublicKey: encode(row.OTKPub),
		}
	}
	return b, nil
}

func (s *Service) Count(ctx context.Context, userID, deviceID uuid.UUID) (CountResponse, error) {
	n, err := s.repo.CountOneTime(ctx, userID, deviceID)
	if err != nil {
		return CountResponse{}, err
	}
	return CountResponse{OneTimeRemaining: n}, nil
}

func decode(s string) ([]byte, error) {
	if b, err := base64.RawURLEncoding.DecodeString(s); err == nil {
		return b, nil
	}
	// Accept padded standard base64 too — clients vary.
	return base64.StdEncoding.DecodeString(s)
}

func encode(b []byte) string { return base64.RawURLEncoding.EncodeToString(b) }

// IdentityResponse is the cheap half of a bundle: who the peer currently is,
// with no key consumed.
type IdentityResponse struct {
	UserID      string `json:"user_id"`
	DeviceID    string `json:"device_id"`
	IdentityKey string `json:"identity_key"`
}

// IdentityByUsername answers "what identity does this peer publish now?".
//
// A session is bound to the identity it was established against. When a peer
// reinstalls or signs in fresh, that identity changes and every message
// encrypted under the old session becomes undecryptable for them — with no
// signal on the sending side that anything is wrong. This is what lets the
// sender notice.
func (s *Service) IdentityByUsername(ctx context.Context, callerID uuid.UUID, username string) (*IdentityResponse, error) {
	u, err := s.peerForLookup(ctx, callerID, username)
	if err != nil {
		return nil, err
	}
	deviceID, identity, err := s.repo.FetchIdentity(ctx, u.ID)
	if err != nil {
		if IsNoRows(err) {
			return nil, ErrNoBundle
		}
		return nil, fmt.Errorf("fetch identity: %w", err)
	}
	return &IdentityResponse{
		UserID:      u.ID.String(),
		DeviceID:    deviceID.String(),
		IdentityKey: encode(identity),
	}, nil
}

// PublishedIdentity is one person of an answer to many.
type PublishedIdentity struct {
	UserID      string `json:"user_id"`
	IdentityKey string `json:"identity_key"`
}

// MostIdentities is how many people can be asked about at once.
const MostIdentities = 500

// Identities is IdentityByUsername for the members of a group: somebody who hands
// out their key to a hundred people must not have to ask a hundred times. Whoever
// has no keys, or is not in a chat with the caller, is left out.
func (s *Service) Identities(ctx context.Context, callerID uuid.UUID, ids []uuid.UUID) ([]PublishedIdentity, error) {
	if len(ids) == 0 || len(ids) > MostIdentities {
		return nil, ErrInvalidPayload
	}
	rows, err := s.repo.FetchIdentities(ctx, callerID, ids)
	if err != nil {
		return nil, err
	}
	out := make([]PublishedIdentity, len(rows))
	for i, r := range rows {
		out[i] = PublishedIdentity{UserID: r.UserID.String(), IdentityKey: encode(r.Identity)}
	}
	return out, nil
}
