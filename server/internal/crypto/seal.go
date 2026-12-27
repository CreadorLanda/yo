package crypto

import (
	"bytes"
	"crypto/rand"
	"crypto/sha512"
	"encoding/base64"
	"fmt"
	"slices"
	"strings"

	"golang.org/x/crypto/curve25519"
	"golang.org/x/crypto/nacl/secretbox"
)

// Sealer closes texts so that only the phones of one person open them. The
// server cannot: what it closed them with is gone as soon as it is done. The
// app opens them with the key it reads its messages with
// (mobile/data/crypto/seal.ts).
type Sealer struct {
	public []byte
	phones []phone
}

type phone struct{ key, shared []byte }

const (
	// sealedPrefix says how a text was closed. sealLabel is part of the keys:
	// changing it makes every text closed before unreadable.
	sealedPrefix = "zs1."
	sealLabel    = "zwo-seal-v1"

	saltSize = 16
	slotSize = 32 + secretbox.Overhead
	maxSlots = 8
)

// Every key below closes one thing, once.
var onceNonce [24]byte

// NewSealer takes the public keys of the phones: the 32 bytes messages are read
// with, alone or followed by the 32 the phone signs with. With none that can be
// used it closes nothing, and says so with an empty text.
func NewSealer(phones [][]byte) (Sealer, error) {
	secret := make([]byte, curve25519.ScalarSize)
	if _, err := rand.Read(secret); err != nil {
		return Sealer{}, fmt.Errorf("sealing key: %w", err)
	}
	public, err := curve25519.X25519(secret, curve25519.Basepoint)
	if err != nil {
		return Sealer{}, fmt.Errorf("sealing key: %w", err)
	}
	s := Sealer{public: public}
	for _, key := range phones {
		if len(key) == 2*curve25519.PointSize {
			key = key[:curve25519.PointSize]
		}
		if slices.ContainsFunc(s.phones, func(p phone) bool { return bytes.Equal(p.key, key) }) {
			continue
		}
		// One that is not a key is no phone of anybody's.
		if shared, err := curve25519.X25519(secret, key); err == nil && len(s.phones) < maxSlots {
			s.phones = append(s.phones, phone{key: key, shared: shared})
		}
	}
	return s, nil
}

// Seal closes a text. Empty when there is no phone to open it, or no text.
//
//	public(32) | salt(16) | slots(1) | slots × key of the text, closed for a phone(48) | text, closed
func (s Sealer) Seal(text string) (string, error) {
	if len(s.phones) == 0 || text == "" {
		return "", nil
	}
	var salt [saltSize]byte
	var key [32]byte
	for _, b := range [][]byte{salt[:], key[:]} {
		if _, err := rand.Read(b); err != nil {
			return "", fmt.Errorf("seal: %w", err)
		}
	}
	out := bytes.NewBuffer(nil)
	out.Write(s.public)
	out.Write(salt[:])
	out.WriteByte(byte(len(s.phones)))
	for _, p := range s.phones {
		wrap := slotKey(p.shared, s.public, p.key, salt[:])
		out.Write(secretbox.Seal(nil, key[:], &onceNonce, &wrap))
	}
	out.Write(secretbox.Seal(nil, []byte(text), &onceNonce, &key))
	return sealedPrefix + base64.RawURLEncoding.EncodeToString(out.Bytes()), nil
}

func slotKey(shared, public, phone, salt []byte) [32]byte {
	b64 := base64.RawURLEncoding.EncodeToString
	sum := sha512.Sum512(append(bytes.Clone(shared), strings.Join([]string{sealLabel, b64(public), b64(phone), b64(salt)}, "|")...))
	return [32]byte(sum[:32])
}

// OpenSealed is what the app does with one, for tests.
func OpenSealed(secret []byte, sealed string) (string, bool) {
	code, ok := strings.CutPrefix(sealed, sealedPrefix)
	raw, err := base64.RawURLEncoding.DecodeString(code)
	if !ok || err != nil || len(raw) < 32+saltSize+1 {
		return "", false
	}
	public, salt, n, rest := raw[:32], raw[32:32+saltSize], int(raw[32+saltSize]), raw[32+saltSize+1:]
	shared, err := curve25519.X25519(secret, public)
	mine, err2 := curve25519.X25519(secret, curve25519.Basepoint)
	if err != nil || err2 != nil || len(rest) < n*slotSize {
		return "", false
	}
	wrap := slotKey(shared, public, mine, salt)
	for i := range n {
		key, ok := secretbox.Open(nil, rest[i*slotSize:(i+1)*slotSize], &onceNonce, &wrap)
		if !ok {
			continue
		}
		text, ok := secretbox.Open(nil, rest[n*slotSize:], &onceNonce, (*[32]byte)(key))
		return string(text), ok
	}
	return "", false
}
