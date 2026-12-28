package notifications

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
)

// A call to somebody who is not in the app (#810): the worker with a real
// database, and with Apple and Expo played by two servers of the test.

type phones struct {
	mu sync.Mutex
	// apple answers each VoIP push with the next of these, and 200 after them.
	answers []int
	reason  string
	voip    []http.Header
	expo    []expoMessage
}

func (p *phones) apple(w http.ResponseWriter, r *http.Request) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.voip = append(p.voip, r.Header.Clone())
	status := http.StatusOK
	if len(p.answers) > 0 {
		status, p.answers = p.answers[0], p.answers[1:]
	}
	w.WriteHeader(status)
	if status != http.StatusOK {
		_, _ = io.WriteString(w, `{"reason":"`+p.reason+`"}`)
	}
}

func (p *phones) expoPush(w http.ResponseWriter, r *http.Request) {
	p.mu.Lock()
	defer p.mu.Unlock()
	var got []expoMessage
	_ = json.NewDecoder(r.Body).Decode(&got)
	p.expo = append(p.expo, got...)
	tickets := make([]expoTicket, len(got))
	for i := range tickets {
		tickets[i].Status = "ok"
	}
	_ = json.NewEncoder(w).Encode(expoResponse{Data: tickets})
}

func ringWorker(t *testing.T, repo *Repository, p *phones, withKey bool) *Worker {
	t.Helper()
	apple := httptest.NewServer(http.HandlerFunc(p.apple))
	expo := httptest.NewServer(http.HandlerFunc(p.expoPush))
	t.Cleanup(apple.Close)
	t.Cleanup(expo.Close)
	var opts WorkerOpts
	if withKey {
		key, _ := testP8(t)
		opts.APNs = APNsConfig{KeyID: "K", TeamID: "T", KeyPEM: key, BaseURL: apple.URL}
	}
	w := NewWorker(repo, nil, opts)
	w.expo.endpoint = expo.URL
	return w
}

func TestACallReachesAnIPhoneByOneWayOrTheOther(t *testing.T) {
	pool := devicesDB(t)
	repo := NewRepository(pool)
	ctx := context.Background()
	const nobody = "Unregistered"

	for name, c := range map[string]struct {
		withKey, noPush bool
		answers         []int
		reason          string
		voip, banners   int
	}{
		"CallKit rings, and there is no banner": {withKey: true, voip: 1},
		"Apple is busy once":                    {withKey: true, answers: []int{503}, voip: 2},
		"Apple is down":                         {withKey: true, answers: []int{503, 503}, voip: 2, banners: 1},
		"the key is wrong":                      {withKey: true, answers: []int{403}, reason: "InvalidProviderToken", voip: 1, banners: 1},
		"the PushKit token is dead":             {withKey: true, answers: []int{410}, reason: nobody, voip: 1, banners: 1},
		"the server has no key":                 {banners: 1},
		"notifications refused on the phone":    {withKey: true, noPush: true, voip: 1},
	} {
		t.Run(name, func(t *testing.T) {
			user, device := mkDeviceUser(t, pool), uuid.New()
			if !c.noPush {
				if _, err := repo.UpsertDevice(ctx, user, device, PlatformIOS, "ExponentPushToken["+uuid.NewString()+"]", "pt"); err != nil {
					t.Fatal(err)
				}
			}
			p := &phones{answers: c.answers, reason: c.reason}
			w := ringWorker(t, repo, p, c.withKey)
			svc := NewService(repo, nil).WithVoip(w.Voip())
			token := strings.ReplaceAll(uuid.NewString()+uuid.NewString(), "-", "")
			if err := svc.SetVoipToken(ctx, user, device, token); err != nil {
				t.Fatal(err)
			}
			if svc.HasVoipDevice(ctx, user) != c.withKey {
				t.Fatalf("HasVoipDevice = %v: an open app would keep quiet for a ring that does not come", !c.withKey)
			}
			raw, _ := json.Marshal(PushJob{UserID: user.String(), Title: "Ana", Body: "Chamada a tocar", Category: "calls",
				Data: map[string]string{"type": "call.incoming", "chat_id": "c1", "mode": "voice", CollapseKey: "call-c1"}})
			w.handle(ctx, string(raw))
			if len(p.voip) != c.voip || len(p.expo) != c.banners {
				t.Fatalf("voip pushes = %d, want %d; banners = %d, want %d", len(p.voip), c.voip, len(p.expo), c.banners)
			}
			if len(p.expo) == 1 {
				if m := p.expo[0]; m.Sound != "default" || m.Priority != "high" || m.Body == "" || m.CollapseID != "call-c1" {
					t.Fatalf("a banner that is not heard, or stays after the call: %+v", m)
				}
			}
			if len(p.voip) > 0 {
				kept, _ := strconv.ParseInt(p.voip[0].Get("apns-expiration"), 10, 64)
				if left := time.Until(time.Unix(kept, 0)); left < 5*time.Second || left > 10*time.Second {
					t.Fatalf("Apple keeps the ring for %v, want about 10 s: longer, it may ring for a call that is over", left)
				}
			}
		})
	}
}

func TestTheEndOfACallIsNotKeptByApple(t *testing.T) {
	if got := voipExpires(map[string]string{"type": "call.ended"}, time.Now()); got != "0" {
		t.Fatalf("apns-expiration of call.ended = %s, want 0", got)
	}
}

func TestOnlyAFaultThatMayPassIsTriedAgain(t *testing.T) {
	for _, c := range []struct {
		err  error
		want bool
	}{
		{nil, false},
		{errors.New("connection reset"), true},
		{&apnsError{Status: 503}, true},
		{&apnsError{Status: 429}, true},
		{&apnsError{Status: 403, Reason: "InvalidProviderToken"}, false},
		{&apnsError{Status: 410, Reason: "Unregistered"}, false},
	} {
		if got := voipWorthRetrying(c.err); got != c.want {
			t.Errorf("voipWorthRetrying(%v) = %v, want %v", c.err, got, c.want)
		}
	}
}

func TestAPhoneRingsOnlyForWhoSignedInLast(t *testing.T) {
	pool := devicesDB(t)
	repo := NewRepository(pool)
	ctx := context.Background()
	ana, bia := mkDeviceUser(t, pool), mkDeviceUser(t, pool)
	token := strings.Repeat("cd", 16) + strings.ReplaceAll(uuid.NewString(), "-", "")
	if err := repo.SetVoipToken(ctx, ana, uuid.New(), token); err != nil {
		t.Fatal(err)
	}
	second := uuid.New()
	if err := repo.SetVoipToken(ctx, bia, second, token); err != nil {
		t.Fatal(err)
	}
	if devs, _ := repo.ListVoipDevices(ctx, ana); len(devs) != 0 {
		t.Fatalf("ana's calls still ring on bia's phone: %+v", devs)
	}
	// Notifications allowed later: the same row, now with both.
	push := "ExponentPushToken[" + uuid.NewString() + "]"
	if _, err := repo.UpsertDevice(ctx, bia, second, PlatformIOS, push, "pt"); err != nil {
		t.Fatal(err)
	}
	if devs, _ := repo.ListVoipDevices(ctx, bia); len(devs) != 1 || devs[0].PushToken != push || devs[0].VoipToken != token {
		t.Fatalf("bia's phone = %+v", devs)
	}
}
