package zwosocial

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"strings"
	"testing"
	"time"
)

// fakeServer is a key server in memory.
type fakeServer struct {
	bundles    map[string]UploadKeysRequest
	senderKeys []struct {
		SenderKeyEntry
		For string
	}
}

type partyServer struct {
	s        *fakeServer
	id, name string
}

func (p partyServer) UploadKeys(_ context.Context, b UploadKeysRequest) (int, error) {
	p.s.bundles[p.name] = b
	return len(b.OneTimePreKeys), nil
}

func (p partyServer) Bundle(_ context.Context, u string) (PreKeyBundle, error) {
	b, ok := p.s.bundles[u]
	if !ok {
		return PreKeyBundle{}, errors.New("404")
	}
	var out PreKeyBundle
	out.IdentityKey = b.IdentityKey
	out.SignedPreKey.KeyID = b.SignedPreKey.KeyID
	out.SignedPreKey.PublicKey = b.SignedPreKey.PublicKey
	out.SignedPreKey.Signature = b.SignedPreKey.Signature
	if len(b.OneTimePreKeys) > 0 {
		otk := b.OneTimePreKeys[0]
		b.OneTimePreKeys = b.OneTimePreKeys[1:]
		p.s.bundles[u] = b
		out.OneTimePreKey = &otk
	}
	return out, nil
}

func (p partyServer) FetchSenderKeys(_ context.Context, chatID string) (int, []SenderKeyEntry, error) {
	var out []SenderKeyEntry
	for _, k := range p.s.senderKeys {
		if k.For == p.id {
			out = append(out, k.SenderKeyEntry)
		}
	}
	return 1, out, nil
}

func (p partyServer) PublishSenderKeys(_ context.Context, _ string, epoch int, entries []SealedKey) error {
	for _, e := range entries {
		p.s.senderKeys = append(p.s.senderKeys, struct {
			SenderKeyEntry
			For string
		}{SenderKeyEntry{UserID: p.id, Epoch: epoch, Ciphertext: e.Ciphertext}, e.UserID})
	}
	return nil
}

func party(t *testing.T, s *fakeServer, id, name string) *E2EE {
	t.Helper()
	e := NewE2EE(NewMemoryStore(), id, partyServer{s, id, name})
	if err := e.PublishKeys(context.Background()); err != nil {
		t.Fatal(err)
	}
	return e
}

func TestPairwiseRoundTrip(t *testing.T) {
	ctx := context.Background()
	s := &fakeServer{bundles: map[string]UploadKeysRequest{}}
	ana, bot := party(t, s, "ana-id", "ana"), party(t, s, "bot-id", "helper_bot")
	first, err := ana.Encrypt(ctx, "bot-id", "olá", "helper_bot")
	if err != nil {
		t.Fatal(err)
	}
	if got, err := bot.Decrypt("ana-id", first); err != nil || got != "olá" {
		t.Fatalf("bot opened %q, %v", got, err)
	}
	reply, err := bot.Encrypt(ctx, "ana-id", "oi Ana", "")
	if err != nil {
		t.Fatal(err)
	}
	if got, err := ana.Decrypt("bot-id", reply); err != nil || got != "oi Ana" {
		t.Fatalf("ana opened %q, %v", got, err)
	}
	if _, err := bot.Decrypt("ana-id", first); !errors.Is(err, ErrDecrypt) {
		t.Fatal("replay of the first envelope must be refused")
	}
	if _, err := bot.Decrypt("ana-id", first[:len(first)-4]+"AAAA"); !errors.Is(err, ErrDecrypt) {
		t.Fatalf("tampering: %v", err)
	}
}

// TestDirectionsDoNotShareKeys is #676: both sides of a session hold the same
// root and count from zero. Sealed the old way, the same text at the same
// counter came out byte for byte identical in both directions.
func TestDirectionsDoNotShareKeys(t *testing.T) {
	ctx := context.Background()
	s := &fakeServer{bundles: map[string]UploadKeysRequest{}}
	ana, bot := party(t, s, "ana-id", "ana"), party(t, s, "bot-id", "helper_bot")
	fromAna, err := ana.Encrypt(ctx, "bot-id", "ok", "helper_bot")
	if err != nil {
		t.Fatal(err)
	}
	if got, err := bot.Decrypt("ana-id", fromAna); err != nil || got != "ok" {
		t.Fatalf("bot opened %q, %v", got, err)
	}
	fromBot, err := bot.Encrypt(ctx, "ana-id", "ok", "")
	if err != nil {
		t.Fatal(err)
	}
	var ha, hb header
	ba, err := parseEnvelope(fromAna, envelopePrefix, &ha)
	if err != nil {
		t.Fatal(err)
	}
	bb, err := parseEnvelope(fromBot, envelopePrefix, &hb)
	if err != nil {
		t.Fatal(err)
	}
	if ha.N != 0 || hb.N != 0 || ha.V != 2 || hb.V != 2 {
		t.Fatalf("headers: %+v %+v", ha, hb)
	}
	if string(ba) == string(bb) || string(ba[:24]) == string(bb[:24]) {
		t.Fatal("both directions sealed with the same key and nonce")
	}
	if got, err := ana.Decrypt("bot-id", fromBot); err != nil || got != "ok" {
		t.Fatalf("ana opened %q, %v", got, err)
	}
}

func TestGroupRoundTrip(t *testing.T) {
	ctx := context.Background()
	s := &fakeServer{bundles: map[string]UploadKeysRequest{}}
	ana, bot := party(t, s, "ana-id", "ana"), party(t, s, "bot-id", "helper_bot")
	members := []Member{{"ana-id", "ana"}, {"bot-id", "helper_bot"}}
	env, err := bot.EncryptForGroup(ctx, "g1", "bom dia", 1, members)
	if err != nil {
		t.Fatal(err)
	}
	if got, err := ana.DecryptGroup(ctx, "g1", env); err != nil || got != "bom dia" {
		t.Fatalf("ana opened %q, %v", got, err)
	}
}

// TestTypeScriptInteropV2 opens a v2 direct message (#676) the TypeScript SDK
// sealed for the bot whose keys are in interop.json.
func TestTypeScriptInteropV2(t *testing.T) {
	raw, err := os.ReadFile("testdata/interop.json")
	if err != nil {
		t.Fatal(err)
	}
	var keys struct {
		BotKeys DeviceKeys `json:"botKeys"`
	}
	if err := json.Unmarshal(raw, &keys); err != nil {
		t.Fatal(err)
	}
	raw, err = os.ReadFile("testdata/interop-v2.json")
	if err != nil {
		t.Fatal(err)
	}
	var fx struct {
		Direct string `json:"direct"`
	}
	if err := json.Unmarshal(raw, &fx); err != nil {
		t.Fatal(err)
	}
	var h header
	if _, err := parseEnvelope(fx.Direct, envelopePrefix, &h); err != nil || h.V != 2 {
		t.Fatalf("fixture is not v2: %+v %v", h, err)
	}
	store := NewMemoryStore()
	_ = store.Set("keys", keys.BotKeys)
	bot := NewE2EE(store, "bot-id", partyServer{&fakeServer{bundles: map[string]UploadKeysRequest{}}, "bot-id", "helper_bot"})
	if got, err := bot.Decrypt("ana-id", fx.Direct); err != nil || got != `olá bot — /remind what:"água"` {
		t.Fatalf("direct v2: %q %v", got, err)
	}
}

// TestTypeScriptInterop opens what the TypeScript SDK sealed — the same
// protocol as the app — with the bot's keys. Its direct message is v1,
// history from before #676 that must stay readable.
func TestTypeScriptInterop(t *testing.T) {
	raw, err := os.ReadFile("testdata/interop.json")
	if err != nil {
		t.Fatal(err)
	}
	var fx struct {
		BotKeys    DeviceKeys       `json:"botKeys"`
		Direct     string           `json:"direct"`
		Group      string           `json:"group"`
		SenderKeys []SenderKeyEntry `json:"senderKeys"`
	}
	if err := json.Unmarshal(raw, &fx); err != nil {
		t.Fatal(err)
	}
	store := NewMemoryStore()
	_ = store.Set("keys", fx.BotKeys)
	s := &fakeServer{bundles: map[string]UploadKeysRequest{}}
	for _, k := range fx.SenderKeys {
		s.senderKeys = append(s.senderKeys, struct {
			SenderKeyEntry
			For string
		}{k, "bot-id"})
	}
	bot := NewE2EE(store, "bot-id", partyServer{s, "bot-id", "helper_bot"})
	got, err := bot.Decrypt("ana-id", fx.Direct)
	if err != nil || got != `olá bot — /remind what:"água"` {
		t.Fatalf("direct: %q %v", got, err)
	}
	inv := ParseInvocation(got[strings.Index(got, "/"):])
	if inv == nil || inv.Name != "remind" || inv.Options["what"] != "água" {
		t.Fatalf("invocation: %+v", inv)
	}
	if got, err := bot.DecryptGroup(context.Background(), "g1", fx.Group); err != nil || got != "mensagem para o grupo" {
		t.Fatalf("group: %q %v", got, err)
	}
}

func TestHostileBundleIsRefused(t *testing.T) {
	ctx := context.Background()
	s := &fakeServer{bundles: map[string]UploadKeysRequest{}}
	ana, _ := party(t, s, "ana-id", "ana"), party(t, s, "bot-id", "helper_bot")

	b := s.bundles["helper_bot"]
	origSig := b.SignedPreKey.Signature
	stolen := newKeyPair()
	b.SignedPreKey.PublicKey = toB64(stolen.Public)
	s.bundles["helper_bot"] = b
	if _, err := ana.Encrypt(ctx, "bot-id", "oi", "helper_bot"); err == nil {
		t.Fatal("substituted SPK accepted")
	}

	b.SignedPreKey.Signature = ""
	s.bundles["helper_bot"] = b
	if _, err := ana.Encrypt(ctx, "fresh-id", "oi", "helper_bot"); err == nil {
		t.Fatal("empty signature accepted")
	}

	b.SignedPreKey.Signature = origSig[:len(origSig)-2] + "aa"
	s.bundles["helper_bot"] = b
	if _, err := ana.Encrypt(ctx, "other-id", "oi", "helper_bot"); err == nil {
		t.Fatal("corrupt signature accepted")
	}
}

func TestDirectAndGroupReplayRejected(t *testing.T) {
	ctx := context.Background()
	s := &fakeServer{bundles: map[string]UploadKeysRequest{}}
	ana, bot := party(t, s, "ana-id", "ana"), party(t, s, "bot-id", "helper_bot")
	a, err := ana.Encrypt(ctx, "bot-id", "a", "helper_bot")
	if err != nil {
		t.Fatal(err)
	}
	b, _ := ana.Encrypt(ctx, "bot-id", "b", "")
	c, _ := ana.Encrypt(ctx, "bot-id", "c", "")
	if got, err := bot.Decrypt("ana-id", c); err != nil || got != "c" {
		t.Fatalf("out of order c: %q %v", got, err)
	}
	if got, err := bot.Decrypt("ana-id", a); err != nil || got != "a" {
		t.Fatalf("out of order a: %q %v", got, err)
	}
	if got, err := bot.Decrypt("ana-id", b); err != nil || got != "b" {
		t.Fatalf("out of order b: %q %v", got, err)
	}
	if _, err := bot.Decrypt("ana-id", b); !errors.Is(err, ErrDecrypt) {
		t.Fatal("direct replay accepted")
	}

	members := []Member{{"ana-id", "ana"}, {"bot-id", "helper_bot"}}
	env, err := ana.EncryptForGroup(ctx, "g1", "grupo", 1, members)
	if err != nil {
		t.Fatal(err)
	}
	if got, err := bot.DecryptGroup(ctx, "g1", env); err != nil || got != "grupo" {
		t.Fatalf("group: %q %v", got, err)
	}
	if _, err := bot.DecryptGroup(ctx, "g1", env); !errors.Is(err, ErrDecrypt) {
		t.Fatal("group replay accepted")
	}
}

func TestPingPongReplayRejected(t *testing.T) {
	ctx := context.Background()
	s := &fakeServer{bundles: map[string]UploadKeysRequest{}}
	anaStore := NewMemoryStore()
	ana := NewE2EE(anaStore, "ana-id", partyServer{s, "ana-id", "ana"})
	if err := ana.PublishKeys(ctx); err != nil {
		t.Fatal(err)
	}
	bot := party(t, s, "bot-id", "helper_bot")

	envelopeA, err := ana.Encrypt(ctx, "bot-id", "nota-a", "helper_bot")
	if err != nil {
		t.Fatal(err)
	}
	var sess session
	if ok, err := anaStore.Get("session:bot-id", &sess); err != nil || !ok {
		t.Fatalf("session: %v %v", ok, err)
	}
	sess.SendN = 0
	if err := anaStore.Set("session:bot-id", sess); err != nil {
		t.Fatal(err)
	}
	envelopeB, err := ana.Encrypt(ctx, "bot-id", "nota-b", "")
	if err != nil {
		t.Fatal(err)
	}
	if envelopeA == envelopeB {
		t.Fatal("expected two distinct envelopes at the same counter")
	}
	if got, err := bot.Decrypt("ana-id", envelopeA); err != nil || got != "nota-a" {
		t.Fatalf("A: %q %v", got, err)
	}
	if got, err := bot.Decrypt("ana-id", envelopeB); err != nil || got != "nota-b" {
		t.Fatalf("B: %q %v", got, err)
	}
	if _, err := bot.Decrypt("ana-id", envelopeA); !errors.Is(err, ErrDecrypt) {
		t.Fatal("replay of A accepted")
	}
	if _, err := bot.Decrypt("ana-id", envelopeB); !errors.Is(err, ErrDecrypt) {
		t.Fatal("replay of B accepted")
	}
	if _, err := bot.Decrypt("ana-id", envelopeA); !errors.Is(err, ErrDecrypt) {
		t.Fatal("second replay of A accepted")
	}
}

func TestMalformedIdentityDoesNotPanic(t *testing.T) {
	if VerifySPKSignature("!!!not-valid-base64!!!", "aaaa", "bbbb") {
		t.Fatal("malformed identity accepted")
	}
	if VerifySPKSignature("", "aaaa", "bbbb") {
		t.Fatal("empty identity accepted")
	}
}

func TestWebhookSignature(t *testing.T) {
	body := []byte(`{"id":1,"type":"ping"}`)
	now := time.Unix(1_800_000_000, 0)
	ts := "1800000000"
	sig := "sha256=" + hmacHex("whsec_x", ts+"."+string(body))
	if !VerifySignature("whsec_x", ts, body, sig, now) {
		t.Fatal("valid delivery refused")
	}
	if VerifySignature("whsec_x", ts, body, sig, now.Add(6*time.Minute)) {
		t.Fatal("replay accepted")
	}
	if VerifySignature("other", ts, body, sig, now) {
		t.Fatal("wrong secret accepted")
	}
}

func TestReplyEncoding(t *testing.T) {
	if Text("hi").encode() != "hi" {
		t.Fatal("plain text")
	}
	enc := Reply{Text: "Lunch?", Components: [][]Component{{Button("y", "Yes", "primary")}}}.encode()
	if !strings.HasPrefix(enc, `{"zi1"`) || TextOf(enc) != "Lunch?" {
		t.Fatalf("interactive: %s", enc)
	}
}

func TestGroupKeyOpensAfterManyDirectMessages(t *testing.T) {
	ctx := context.Background()
	s := &fakeServer{bundles: map[string]UploadKeysRequest{}}
	ana, bot := party(t, s, "ana-id", "ana"), party(t, s, "bot-id", "helper_bot")
	members := []Member{{"ana-id", "ana"}, {"bot-id", "helper_bot"}}
	env, err := ana.EncryptForGroup(ctx, "g1", "grupo", 1, members)
	if err != nil {
		t.Fatal(err)
	}
	for i := range 80 {
		m, err := ana.Encrypt(ctx, "bot-id", "m", "helper_bot")
		if err != nil {
			t.Fatal(err)
		}
		if _, err := bot.Decrypt("ana-id", m); err != nil {
			t.Fatalf("direct %d: %v", i, err)
		}
	}
	if got, err := bot.DecryptGroup(ctx, "g1", env); err != nil || got != "grupo" {
		t.Fatalf("group: %q %v", got, err)
	}
}

func TestARestartedSessionIsReadHoweverMuchWasSaidBefore(t *testing.T) {
	ctx := context.Background()
	s := &fakeServer{bundles: map[string]UploadKeysRequest{}}
	store := NewMemoryStore()
	ana := NewE2EE(store, "ana-id", partyServer{s, "ana-id", "ana"})
	if err := ana.PublishKeys(ctx); err != nil {
		t.Fatal(err)
	}
	bot := party(t, s, "bot-id", "helper_bot")
	var late string
	for i := range 80 {
		m, err := ana.Encrypt(ctx, "bot-id", "m", "helper_bot")
		if err != nil {
			t.Fatal(err)
		}
		late = m
		if i < 79 {
			if _, err := bot.Decrypt("ana-id", m); err != nil {
				t.Fatalf("direct %d: %v", i, err)
			}
		}
	}
	// The same identity, with the session gone: counters start at zero again.
	if err := store.Delete("session:bot-id"); err != nil {
		t.Fatal(err)
	}
	again, err := ana.Encrypt(ctx, "bot-id", "de novo", "helper_bot")
	if err != nil {
		t.Fatal(err)
	}
	if got, err := bot.Decrypt("ana-id", again); err != nil || got != "de novo" {
		t.Fatalf("new root: %q %v", got, err)
	}
	if got, err := bot.Decrypt("ana-id", late); err != nil || got != "m" {
		t.Fatalf("late, under the old root: %q %v", got, err)
	}
	next, _ := ana.Encrypt(ctx, "bot-id", "e mais", "")
	if got, err := bot.Decrypt("ana-id", next); err != nil || got != "e mais" {
		t.Fatalf("next: %q %v", got, err)
	}
	if _, err := bot.Decrypt("ana-id", again); !errors.Is(err, ErrDecrypt) {
		t.Fatal("replay accepted")
	}
}
