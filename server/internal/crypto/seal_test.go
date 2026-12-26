package crypto

import (
	"bytes"
	"crypto/rand"
	"encoding/base64"
	"strings"
	"testing"

	"golang.org/x/crypto/curve25519"
)

func phoneKeys(t *testing.T) (public, secret []byte) {
	t.Helper()
	secret = make([]byte, 32)
	if _, err := rand.Read(secret); err != nil {
		t.Fatal(err)
	}
	public, err := curve25519.X25519(secret, curve25519.Basepoint)
	if err != nil {
		t.Fatal(err)
	}
	return public, secret
}

func TestSealedTextOpensOnlyOnThePhones(t *testing.T) {
	onePub, one := phoneKeys(t)
	twoPub, two := phoneKeys(t)
	_, other := phoneKeys(t)
	s, err := NewSealer([][]byte{onePub, make([]byte, 32), {1, 2}, twoPub})
	if err != nil {
		t.Fatal(err)
	}
	const text = "vem às 18h 💙"
	sealed, err := s.Seal(text)
	if err != nil || strings.Contains(sealed, text) {
		t.Fatalf("%q %v", sealed, err)
	}
	for _, secret := range [][]byte{one, two} {
		if got, ok := OpenSealed(secret, sealed); !ok || got != text {
			t.Errorf("a phone read %q %v", got, ok)
		}
	}
	if got, ok := OpenSealed(other, sealed); ok {
		t.Errorf("someone else read %q", got)
	}
	again, _ := s.Seal(text)
	if again == sealed {
		t.Error("the same text looks the same twice")
	}
	// A changed byte anywhere does not open as something else.
	raw, _ := base64.RawURLEncoding.DecodeString(strings.TrimPrefix(sealed, sealedPrefix))
	for _, at := range []int{0, 40, 60, len(raw) - 1} {
		bad := bytes.Clone(raw)
		bad[at] ^= 1
		if got, ok := OpenSealed(one, sealedPrefix+base64.RawURLEncoding.EncodeToString(bad)); ok {
			t.Errorf("changed at %d, still read %q", at, got)
		}
	}
	for _, junk := range []string{"", "olá", sealedPrefix, sealedPrefix + "AAAA", sealed[:80]} {
		if _, ok := OpenSealed(one, junk); ok {
			t.Errorf("%q opened", junk)
		}
	}
}

// Newer apps publish the key they sign with after the one they read with.
func TestAPhoneThatAlsoSignsOpensTheSameWay(t *testing.T) {
	pub, secret := phoneKeys(t)
	signs, _ := phoneKeys(t)
	s, err := NewSealer([][]byte{append(bytes.Clone(pub), signs...), pub})
	if err != nil {
		t.Fatal(err)
	}
	sealed, err := s.Seal("olá")
	if got, ok := OpenSealed(secret, sealed); err != nil || !ok || got != "olá" {
		t.Errorf("read %q %v %v", got, ok, err)
	}
	if len(s.phones) != 1 {
		t.Errorf("closed for %d phones, and there is one", len(s.phones))
	}
}

func TestNothingIsSealedForNobody(t *testing.T) {
	s, err := NewSealer(nil)
	if err != nil {
		t.Fatal(err)
	}
	if sealed, err := s.Seal("olá"); err != nil || sealed != "" {
		t.Errorf("%q %v", sealed, err)
	}
	public, _ := phoneKeys(t)
	s, _ = NewSealer([][]byte{public})
	if sealed, _ := s.Seal(""); sealed != "" {
		t.Errorf("no words became %q", sealed)
	}
}

// mobile/__tests__/seal.test.ts opens this same one: the two halves have to agree.
func TestSealedByAnEarlierServer(t *testing.T) {
	secret := bytes.Repeat([]byte{7}, 32)
	if got, ok := OpenSealed(secret, sealedOnce); !ok || got != "Olá! Ainda há a azul? 💙" {
		t.Errorf("%q %v", got, ok)
	}
}

const sealedOnce = "zs1.nDoW091iBrSd8OUmSRJfxJC_mQUbZmLUbrSEKQVmKWoZIyQu6NbD2ufaBVhjMApbAhNzP13u8cNksu2eOTG4sghentBUToaooJkn-3D_LZXr1zdQxMhj0pSHw1CxrQfm3LigDfzyRI5sXPQzEVGXxWWjYosniLecDHl4xSOhZkYZ_AfFNpcOCmqzkoy5rVGr0c3mklB5ZMIAf8arNCcwYfiUDxtZUhvQJi0_uU4CDHNhAZhV0ZU_SPT8HyGQ"
