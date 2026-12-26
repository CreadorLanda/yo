package creations

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"
)

// Channel is who a version is for.
type Channel string

const (
	Public Channel = "public"
	Beta   Channel = "beta"
	Dev    Channel = "dev"
)

func (c Channel) Valid() bool { return c == Public || c == Beta || c == Dev }

// Seal says what a version is, down to each of its files. A phone runs what a
// seal says and nothing else, whoever hands it the bytes.
type Seal struct {
	Format      string                `json:"format"`
	Version     int                   `json:"version"`
	ID          string                `json:"id"`
	Kind        Kind                  `json:"kind"`
	Release     string                `json:"release"`
	Build       string                `json:"build"`
	Channel     Channel               `json:"channel"`
	Creator     string                `json:"creator"`
	Hash        string                `json:"hash"`
	Size        int64                 `json:"size"`
	Permissions []string              `json:"permissions"`
	Network     []string              `json:"network"`
	AgeRating   string                `json:"age_rating"`
	Files       map[string]SealedFile `json:"files"`
	SealedAt    time.Time             `json:"sealed_at"`
	// ExpiresAt is nil for what is public. A test does not last.
	ExpiresAt *time.Time `json:"expires_at"`
}

// SealedFile goes as ["<sha-256>", size]: there may be two thousand of them.
type SealedFile struct {
	SHA256 string
	Size   int64
}

func (f SealedFile) MarshalJSON() ([]byte, error) { return json.Marshal([]any{f.SHA256, f.Size}) }

func (f *SealedFile) UnmarshalJSON(src []byte) error {
	var pair []json.RawMessage
	if err := json.Unmarshal(src, &pair); err != nil {
		return err
	}
	if len(pair) != 2 {
		return errors.New("a sealed file is a hash and a size")
	}
	if err := json.Unmarshal(pair[0], &f.SHA256); err != nil {
		return err
	}
	return json.Unmarshal(pair[1], &f.Size)
}

const (
	sealFormat = "zwo.seal"
	// What is signed begins by saying what it is, so that a signature of one
	// thing never passes for one of another.
	sealWords    = "zwo.seal.v1\n"
	revokedWords = "zwo.revoked.v1\n"
)

// NewSeal is the seal of a package as it was checked.
func NewSeal(m *Manifest, files []Entry, size int64, build string, channel Channel, creator string, at time.Time, expires *time.Time) Seal {
	s := Seal{
		Format: sealFormat, Version: 1, ID: m.ID, Kind: m.Kind, Release: m.Release, Build: build, Channel: channel, Creator: creator,
		Hash: Tree(files), Size: size, Permissions: append([]string{}, m.Permissions...), Network: append([]string{}, m.Network...),
		AgeRating: m.AgeRating, Files: make(map[string]SealedFile, len(files)), SealedAt: at.UTC().Truncate(time.Second),
	}
	for _, f := range files {
		s.Files[f.Path] = SealedFile{f.SHA256, f.Size}
	}
	if expires != nil {
		t := expires.UTC().Truncate(time.Second)
		s.ExpiresAt = &t
	}
	return s
}

// Text is what is signed, and what travels. Nobody writes a seal a second time
// from its fields: two ways of writing the same JSON are two signatures.
func (s Seal) Text() (string, error) {
	b, err := json.Marshal(s)
	if err != nil {
		return "", fmt.Errorf("seal: %w", err)
	}
	return string(b), nil
}

// Revoked is the list of what was switched off. Seq only goes up, and a phone
// never goes back to a lower one.
type Revoked struct {
	Seq   int64     `json:"seq"`
	At    time.Time `json:"at"`
	Items []Off     `json:"items"`
}

// Off is one creation, or one version of it, that no phone runs any more.
type Off struct {
	ID string `json:"id"`
	// Build is "*" for all of them.
	Build  string `json:"build"`
	Reason string `json:"reason"`
}

func (r Revoked) Text() (string, error) {
	if r.Items == nil {
		r.Items = []Off{}
	}
	r.At = r.At.UTC().Truncate(time.Second)
	b, err := json.Marshal(r)
	if err != nil {
		return "", fmt.Errorf("list of what is off: %w", err)
	}
	return string(b), nil
}

// Key signs seals. The public half is built into the app.
type Key struct{ private ed25519.PrivateKey }

var (
	ErrKey       = errors.New("the signing key has to be 32 bytes in base64")
	ErrSignature = errors.New("not signed by a known key")
	ErrSeal      = errors.New("the seal does not hold")
)

// ParseKey reads a private key as cmd/creations-key writes it.
func ParseKey(text string) (*Key, error) {
	seed, err := base64.StdEncoding.DecodeString(strings.TrimSpace(text))
	if err != nil || len(seed) != ed25519.SeedSize {
		return nil, ErrKey
	}
	return &Key{ed25519.NewKeyFromSeed(seed)}, nil
}

// KeyFrom makes a key out of a secret that the server already has, so that a
// laptop works with nothing to set up. Never for a server that people use: the
// app of the stores does not know it.
func KeyFrom(secret string) *Key {
	seed := sha256.Sum256([]byte("zwo.creations.dev\n" + secret))
	return &Key{ed25519.NewKeyFromSeed(seed[:])}
}

// Public is the other half, as the app takes it.
func (k *Key) Public() string {
	return base64.StdEncoding.EncodeToString(k.private.Public().(ed25519.PublicKey))
}

// ID is what the key is called beside a signature.
func (k *Key) ID() string { return keyID(k.private.Public().(ed25519.PublicKey)) }

func keyID(public ed25519.PublicKey) string {
	sum := sha256.Sum256(public)
	return hex.EncodeToString(sum[:4])
}

func (k *Key) SignSeal(text string) string    { return k.sign(sealWords, text) }
func (k *Key) SignRevoked(text string) string { return k.sign(revokedWords, text) }

func (k *Key) sign(words, text string) string {
	return base64.StdEncoding.EncodeToString(ed25519.Sign(k.private, []byte(words+text)))
}

// OpenSeal is what a phone does with one: the signature first, then whether the
// hash is the one of its own files. Keys are public ones, in base64.
func OpenSeal(text, signature string, keys []string) (Seal, error) {
	if !signed(sealWords, text, signature, keys) {
		return Seal{}, ErrSignature
	}
	var s Seal
	if err := json.Unmarshal([]byte(text), &s); err != nil {
		return Seal{}, fmt.Errorf("%w: %w", ErrSeal, err)
	}
	files := make([]Entry, 0, len(s.Files))
	for name, f := range s.Files {
		files = append(files, Entry{name, f.SHA256, f.Size})
	}
	if s.Format != sealFormat || s.Version != 1 || Tree(files) != s.Hash {
		return Seal{}, ErrSeal
	}
	return s, nil
}

// OpenRevoked reads the list of what is off, when a known key signed it.
func OpenRevoked(text, signature string, keys []string) (Revoked, error) {
	if !signed(revokedWords, text, signature, keys) {
		return Revoked{}, ErrSignature
	}
	var r Revoked
	if err := json.Unmarshal([]byte(text), &r); err != nil {
		return Revoked{}, fmt.Errorf("%w: %w", ErrSeal, err)
	}
	return r, nil
}

func signed(words, text, signature string, keys []string) bool {
	sig, err := base64.StdEncoding.DecodeString(signature)
	if err != nil {
		return false
	}
	return slices.ContainsFunc(keys, func(k string) bool {
		public, err := base64.StdEncoding.DecodeString(strings.TrimSpace(k))
		return err == nil && len(public) == ed25519.PublicKeySize && ed25519.Verify(public, []byte(words+text), sig)
	})
}
