package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"slices"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"golang.org/x/crypto/curve25519"

	"github.com/CreadorLanda/zwosocial/server/internal/crypto"
	"github.com/CreadorLanda/zwosocial/server/internal/platform/connectors"
)

// ── A pretend Meta ──────────────────────────────────────────────────────────

type said2 struct {
	id, from, text string
	at             time.Time
	// more is whatever else comes with it.
	more map[string]any
}

type call struct {
	action string
	args   map[string]any
}

// meta is Instagram and Facebook, as far as the connector shows them.
type meta struct {
	t     *testing.T
	mu    sync.Mutex
	pages []Target
	chats map[string][]said2 // by who they are with, newest last
	calls []call
	// fail answers an action with an error, once for each.
	fail map[string][]error
}

const metaTimeLayout = "2006-01-02T15:04:05-0700"

func (m *meta) answer(action string, args map[string]any) (json.RawMessage, error, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.calls = append(m.calls, call{action, args})
	if errs := m.fail[action]; len(errs) > 0 {
		m.fail[action] = errs[1:]
		return nil, errs[0], true
	}
	ok := func(v any) (json.RawMessage, error, bool) {
		b, err := json.Marshal(map[string]any{"data": v})
		if err != nil {
			m.t.Error(err)
		}
		return b, nil, true
	}
	fields, _ := args["fields"].(string)
	line := func(s said2) map[string]any {
		out := map[string]any{"id": s.id, "created_time": s.at.UTC().Format(metaTimeLayout), "from": map[string]any{"id": s.from, "username": s.from, "name": strings.ToUpper(s.from)}}
		for key, v := range s.more {
			if strings.Contains(fields, key) {
				out[key] = v
			}
		}
		if strings.Contains(fields, ",message,") {
			out["message"] = s.text
		}
		return out
	}
	switch action {
	case "INSTAGRAM_GET_USER_INFO":
		return ok(map[string]any{"id": "26", "user_id": "178414", "username": "ana.pt"})
	case "FACEBOOK_GET_CURRENT_USER":
		return ok(map[string]any{"id": "10158", "name": "Ana Silva"})
	case "FACEBOOK_LIST_MANAGED_PAGES":
		if fields != "id,name" {
			m.t.Errorf("the pages were asked for with %q: their keys may come along", fields)
		}
		list := []map[string]any{}
		for _, p := range m.pages {
			list = append(list, map[string]any{"id": p.ID, "name": p.Name})
		}
		return ok(map[string]any{"data": list})
	case "INSTAGRAM_POST_IG_USER_MEDIA", "INSTAGRAM_CREATE_CAROUSEL_CONTAINER":
		return ok(map[string]any{"id": fmt.Sprintf("container-%d", len(m.calls))})
	case "FACEBOOK_CREATE_PHOTO_POST":
		return ok(map[string]any{"id": "photo-1"})
	case "INSTAGRAM_LIST_ALL_CONVERSATIONS", "FACEBOOK_GET_PAGE_CONVERSATIONS":
		list := []map[string]any{}
		for who, all := range m.chats {
			c := map[string]any{"id": "c-" + who, "updated_time": all[len(all)-1].at.UTC().Format(metaTimeLayout), "participants": map[string]any{"data": []map[string]any{
				{"id": "555001", "username": "ana.pt", "name": "Loja da Ana"}, {"id": who, "username": who, "name": strings.ToUpper(who)},
			}}}
			if action == "FACEBOOK_GET_PAGE_CONVERSATIONS" {
				lines := []map[string]any{}
				for _, s := range slices.Backward(all) {
					lines = append(lines, line(s))
				}
				c["messages"] = map[string]any{"data": lines}
			}
			list = append(list, c)
		}
		return ok(map[string]any{"data": list})
	case "INSTAGRAM_LIST_ALL_MESSAGES", "FACEBOOK_GET_CONVERSATION_MESSAGES":
		lines := []map[string]any{}
		for _, s := range slices.Backward(m.chats[strings.TrimPrefix(args["conversation_id"].(string), "c-")]) {
			lines = append(lines, line(s))
		}
		// A page holds as many as were asked for, and the cursor is how many
		// were given already.
		limit, _ := args["limit"].(int)
		from := 0
		if after, _ := args["after"].(string); after != "" {
			from, _ = strconv.Atoi(after)
		}
		to := min(from+limit, len(lines))
		out := map[string]any{"data": lines[from:to]}
		if to < len(lines) {
			out["paging"] = map[string]any{"next": "https://graph.example/next", "cursors": map[string]any{"after": strconv.Itoa(to)}}
		} else {
			out["paging"] = map[string]any{"cursors": map[string]any{"after": strconv.Itoa(to)}}
		}
		return ok(out)
	}
	return ok(map[string]any{"id": "done", "message_id": "m-sent"})
}

func (m *meta) says(who, from, text string, ago time.Duration) {
	m.sends(who, from, text, ago, nil)
}

func (m *meta) sends(who, from, text string, ago time.Duration, more map[string]any) string {
	m.mu.Lock()
	defer m.mu.Unlock()
	id := uuid.NewString()
	m.chats[who] = append(m.chats[who], said2{id: id, from: from, text: text, at: time.Now().Add(-ago), more: more})
	return id
}

// of is every call of an action, or of one that starts with it.
func (m *meta) of(action string) []call {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []call
	for _, c := range m.calls {
		if strings.HasPrefix(c.action, action) {
			out = append(out, c)
		}
	}
	return out
}

type fakeFiles struct {
	videos map[uuid.UUID]time.Duration
	gone   map[uuid.UUID]bool
	mu     sync.Mutex
	made   []FileRequest
	drop   map[uuid.UUID]time.Time
	fail   error
}

func (f *fakeFiles) CanFlatten() bool { return true }

func (f *fakeFiles) Own(_ context.Context, _, id uuid.UUID) (bool, time.Duration, error) {
	if f.gone[id] {
		return false, 0, ErrFileGone
	}
	length, video := f.videos[id]
	return video, length, nil
}

func (f *fakeFiles) DropAt(_ context.Context, _, id uuid.UUID, at time.Time) error {
	if f.gone[id] {
		return ErrFileGone
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.drop == nil {
		f.drop = map[uuid.UUID]time.Time{}
	}
	f.drop[id] = at
	return nil
}

func (f *fakeFiles) Flatten(_ context.Context, _ uuid.UUID, req FileRequest, out string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.made = append(f.made, req)
	if f.fail != nil {
		return f.fail
	}
	return os.WriteFile(out, []byte("a picture"), 0o600)
}

type buzz struct {
	category, title, body string
	data                  map[string]string
	native                bool
}

type phones struct {
	mu     sync.Mutex
	pushes []buzz
	events []string
	online bool
	locale string
	keys   [][]byte
	// told is everything the open apps were told.
	told string
}

func (p *phones) NotifyUser(_ context.Context, _ uuid.UUID, category, title, body string, data map[string]string) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.pushes = append(p.pushes, buzz{category, title, body, data, false})
	return nil
}

func (p *phones) NotifyUserNative(ctx context.Context, id uuid.UUID, category, title, body string, data map[string]string) error {
	_ = p.NotifyUser(ctx, id, category, title, body, data)
	p.pushes[len(p.pushes)-1].native = true
	return nil
}

func (p *phones) PublishJSON(_ []uuid.UUID, typ, _ string, what any) {
	p.mu.Lock()
	defer p.mu.Unlock()
	raw, _ := json.Marshal(what)
	p.events, p.told = append(p.events, typ), p.told+string(raw)
}

// PhoneKeys is the phone of whoever the test is about.
func (p *phones) PhoneKeys(context.Context, uuid.UUID) ([][]byte, error) { return p.keys, nil }

// phoneSecret opens what is closed for that phone.
var phoneSecret = bytes.Repeat([]byte{7}, 32)

func read(sealed string) string {
	text, _ := crypto.OpenSealed(phoneSecret, sealed)
	return text
}
func (p *phones) Online(uuid.UUID) bool                        { return p.online }
func (p *phones) UserLocale(context.Context, uuid.UUID) string { return p.locale }

func (p *phones) take(t *testing.T, n int) []buzz {
	t.Helper()
	got := p.pushes
	p.pushes, p.events, p.told = nil, nil, ""
	if len(got) != n {
		t.Fatalf("%d pushes, want %d: %+v", len(got), n, got)
	}
	return got
}

type socialRig struct {
	*rig
	meta   *meta
	files  *fakeFiles
	phones *phones
	me     uuid.UUID
}

func newSocialRig(t *testing.T) *socialRig {
	public, err := curve25519.X25519(phoneSecret, curve25519.Basepoint)
	if err != nil {
		t.Fatal(err)
	}
	r := &socialRig{
		rig: newRig(t), meta: &meta{t: t, chats: map[string][]said2{}, fail: map[string][]error{}, pages: []Target{{ID: "555001", Name: "Loja da Ana"}}},
		files: &fakeFiles{videos: map[uuid.UUID]time.Duration{}, gone: map[uuid.UUID]bool{}}, phones: &phones{locale: "pt", keys: [][]byte{public}},
	}
	r.fake.Answer = r.meta.answer
	r.svc.WithSocial(Social{Files: r.files, Dir: t.TempDir(), PublicURL: "https://api.example.com/api", Push: r.phones, Live: r.phones, Locales: r.phones, Phones: r.phones, Every: 5 * time.Minute})
	r.me = createUser(t, r.pool, "soc_"+uuid.NewString()[:8])
	return r
}

func (r *socialRig) exec(q string, args ...any) {
	r.t.Helper()
	if _, err := r.pool.Exec(context.Background(), q, args...); err != nil {
		r.t.Fatal(err)
	}
}

// go1 takes everything on its way one step further, without the wait.
func (r *socialRig) go1() {
	r.t.Helper()
	r.exec(`UPDATE integration_shares SET due_at = now() WHERE user_id = $1`, r.me)
	due, err := r.svc.repo.DueShares(context.Background(), 10, shareLease)
	if err != nil {
		r.t.Fatal(err)
	}
	for _, sh := range due {
		r.svc.step(context.Background(), sh)
	}
}

func (r *socialRig) share(req ShareRequest) []ShareView {
	r.t.Helper()
	if req.ID == uuid.Nil {
		req.ID = uuid.New()
	}
	v, err := r.svc.Share(context.Background(), r.me, req)
	if err != nil {
		r.t.Fatalf("share: %v", err)
	}
	return v
}

func (r *socialRig) want(status, reason string) ShareView {
	r.t.Helper()
	all, err := r.svc.Shares(context.Background(), r.me)
	if err != nil || len(all) == 0 {
		r.t.Fatalf("shares: %v %v", all, err)
	}
	if all[0].Status != status || all[0].Reason != reason {
		r.t.Fatalf("share is %q %q, want %q %q", all[0].Status, all[0].Reason, status, reason)
	}
	return all[0]
}

// look is the worker's turn.
func (r *socialRig) look(slug string) {
	r.t.Helper()
	row, err := r.svc.repo.SocialOf(context.Background(), r.me, slug)
	if err != nil {
		r.t.Fatal(err)
	}
	r.svc.look(context.Background(), row)
}

func (r *socialRig) inbox() InboxView {
	r.t.Helper()
	v, err := r.svc.Inbox(context.Background(), r.me)
	if err != nil {
		r.t.Fatal(err)
	}
	return v
}

// ── The page and the switches ───────────────────────────────────────────────

func TestAFacebookAccountNeedsOneOfItsPages(t *testing.T) {
	r, ctx := newSocialRig(t), context.Background()
	v, _ := r.connect(r.me, "instagram")
	if v.Social == nil || v.Social.NeedsPage || !v.Social.Inbox || v.Social.AutoStories || !v.Social.CanShare || v.Connection.Account != "ana.pt" {
		t.Fatalf("instagram: %+v", v.Social)
	}
	// The only page is chosen by itself.
	v, _ = r.connect(r.me, "facebook")
	if v.Social == nil || v.Social.NeedsPage || v.Social.Page == nil || v.Social.Page.Name != "Loja da Ana" {
		t.Fatalf("facebook: %+v", v.Social)
	}

	other := createUser(t, r.pool, "soc_"+uuid.NewString()[:8])
	r.meta.pages = append(r.meta.pages, Target{ID: "555002", Name: "Café"})
	v, _ = r.connect(other, "facebook")
	if !v.Social.NeedsPage {
		t.Fatalf("a page was chosen among two: %+v", v.Social)
	}
	if _, err := r.svc.SetSocial(ctx, other, "facebook", SocialRequest{AutoStories: yes()}); !errors.Is(err, ErrPageNeeded) {
		t.Fatalf("published by itself, at no page: %v", err)
	}
	if _, err := r.svc.SetSocial(ctx, other, "facebook", SocialRequest{Page: &Target{ID: "me/../x", Name: "x"}}); !errors.Is(err, ErrPageNeeded) {
		t.Fatalf("not a page: %v", err)
	}
	pages, err := r.svc.Targets(ctx, other, "facebook")
	if err != nil || len(pages) != 2 {
		t.Fatalf("pages: %+v %v", pages, err)
	}
	v, err = r.svc.SetSocial(ctx, other, "facebook", SocialRequest{Page: &pages[1], AutoStories: yes(), Inbox: no()})
	if err != nil || v.Social.NeedsPage || v.Social.Page.ID != "555002" || !v.Social.AutoStories || v.Social.AutoPosts || v.Social.Inbox {
		t.Fatalf("settings: %+v %v", v.Social, err)
	}
	// What is not mentioned stays.
	v, _ = r.svc.SetSocial(ctx, other, "facebook", SocialRequest{AutoPosts: yes()})
	if !v.Social.AutoStories || !v.Social.AutoPosts || v.Social.Inbox {
		t.Fatalf("settings: %+v", v.Social)
	}
	if _, err := r.svc.SetSocial(ctx, other, "gmail", SocialRequest{}); !errors.Is(err, ErrUnknownToolkit) {
		t.Fatalf("gmail: %v", err)
	}
	if _, err := r.svc.SetSocial(ctx, other, "instagram", SocialRequest{}); !errors.Is(err, ErrNotConnected) {
		t.Fatalf("not connected: %v", err)
	}
}

// ── Publishing ──────────────────────────────────────────────────────────────

func fetch(t *testing.T, svc *Service, address string) (int, string) {
	t.Helper()
	gin.SetMode(gin.TestMode)
	e := gin.New()
	RegisterShared(e.Group("/api"), NewController(svc))
	w := httptest.NewRecorder()
	e.ServeHTTP(w, httptest.NewRequest(http.MethodGet, strings.TrimPrefix(address, "https://api.example.com"), nil))
	b, _ := io.ReadAll(w.Body)
	return w.Code, string(b)
}

func TestAStoryGoesToInstagramOnce(t *testing.T) {
	r, ctx := newSocialRig(t), context.Background()
	r.connect(r.me, "instagram")
	photo, over := uuid.New(), uuid.New()
	req := ShareRequest{ID: uuid.New(), Apps: []string{"instagram", "instagram"}, Kind: "story", Caption: "not for a story", Media: []uuid.UUID{photo}, Overlay: &over}
	if v := r.share(req); len(v) != 1 || v[0].Status != "queued" {
		t.Fatalf("share: %+v", v)
	}
	// It is still reading the file the first two times.
	r.meta.fail["INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH"] = []error{
		fmt.Errorf("%w: media is not ready", connectors.ErrAction), fmt.Errorf("%w: media is not ready", connectors.ErrAction), errors.New("timeout"),
	}
	r.go1()
	r.want("queued", "")
	made := r.meta.of("INSTAGRAM_POST_IG_USER_MEDIA")[0].args
	if made["media_type"] != "STORIES" || made["caption"] != nil || made["ig_user_id"] != "178414" || made["video_url"] != nil {
		t.Fatalf("container: %v", made)
	}
	address := made["image_url"].(string)
	if code, body := fetch(t, r.svc, address); code != 200 || body != "a picture" {
		t.Fatalf("Instagram fetched %d %q", code, body)
	}
	for _, bad := range []string{strings.Replace(address, "0-0.jpg", "0-1.jpg", 1), strings.Replace(address, "0-0.jpg", "..%2f..%2fx", 1), "https://api.example.com/api/integrations/shared/" + strings.Repeat("0", 64) + "/0-0.jpg"} {
		if code, _ := fetch(t, r.svc, bad); code != 404 {
			t.Errorf("%s: %d", bad, code)
		}
	}
	r.go1()
	r.go1()
	r.feed.take(t, 0)
	r.go1()
	r.want("done", "")
	publish := r.meta.of("INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH")
	if len(publish) != 4 || publish[3].args["creation_id"] != publish[0].args["creation_id"] || len(r.meta.of("INSTAGRAM_POST_IG_USER_MEDIA")) != 5 {
		t.Fatalf("published with %+v", publish)
	}
	if len(r.files.made) != 1 || !r.files.made[0].Story || *r.files.made[0].Media != photo || *r.files.made[0].Overlay != over {
		t.Fatalf("files: %+v", r.files.made)
	}
	// The picture of the words was only for this; the photo is the story here.
	if at := r.files.drop[over]; len(r.files.drop) != 1 || time.Until(at) < shareLife || time.Until(at) > 72*time.Hour {
		t.Fatalf("what goes later: %v", r.files.drop)
	}

	it := r.feed.take(t, 1)[0]
	if !it.Silent || !strings.Contains(it.Detail, `"event":"shared"`) || !strings.Contains(it.Detail, `"what":"story"`) || !strings.Contains(it.Detail, "https://www.instagram.com/ana.pt/") {
		t.Fatalf("activity: %+v", it)
	}
	// The file is gone with it, and asking again publishes nothing.
	if code, _ := fetch(t, r.svc, address); code != 404 {
		t.Errorf("still there: %d", code)
	}
	if left, _ := os.ReadDir(r.svc.social.Dir); len(left) != 0 {
		t.Errorf("left behind: %v", left)
	}
	if v := r.share(req); v[0].Status != "done" {
		t.Fatalf("again: %+v", v)
	}
	r.go1()
	if n := len(r.meta.of("INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH")); n != 4 {
		t.Fatalf("published %d times", n)
	}

	for name, bad := range map[string]ShareRequest{
		"no id":           {Apps: []string{"instagram"}, Kind: "post", Media: []uuid.UUID{photo}},
		"no app":          {ID: uuid.New(), Kind: "post", Media: []uuid.UUID{photo}},
		"nothing":         {ID: uuid.New(), Apps: []string{"instagram"}, Kind: "story"},
		"two for a story": {ID: uuid.New(), Apps: []string{"instagram"}, Kind: "story", Media: []uuid.UUID{photo, photo}},
		"a photo reel":    {ID: uuid.New(), Apps: []string{"instagram"}, Kind: "reel", Media: []uuid.UUID{photo}},
		"another kind":    {ID: uuid.New(), Apps: []string{"instagram"}, Kind: "ad", Media: []uuid.UUID{photo}},
		"itself over it":  {ID: uuid.New(), Apps: []string{"instagram"}, Kind: "story", Media: []uuid.UUID{photo}, Overlay: &photo},
	} {
		if _, err := r.svc.Share(ctx, r.me, bad); !errors.Is(err, ErrInvalidShare) {
			t.Errorf("%s: %v", name, err)
		}
	}
	if _, err := r.svc.Share(ctx, r.me, ShareRequest{ID: uuid.New(), Apps: []string{"gmail"}, Kind: "post", Media: []uuid.UUID{photo}}); !errors.Is(err, ErrUnknownToolkit) {
		t.Errorf("gmail: %v", err)
	}
	r.files.gone[photo] = true
	if _, err := r.svc.Share(ctx, r.me, ShareRequest{ID: uuid.New(), Apps: []string{"instagram"}, Kind: "post", Media: []uuid.UUID{photo}}); !errors.Is(err, ErrInvalidShare) {
		t.Errorf("someone else's photo: %v", err)
	}
	r.files.gone[over] = true
	if _, err := r.svc.Share(ctx, r.me, ShareRequest{ID: uuid.New(), Apps: []string{"instagram"}, Kind: "story", Overlay: &over}); !errors.Is(err, ErrInvalidShare) {
		t.Errorf("someone else's words: %v", err)
	}
}

func TestALongVideoBecomesSeveralStories(t *testing.T) {
	r := newSocialRig(t)
	r.connect(r.me, "instagram")
	video := uuid.New()
	r.files.videos[video] = 150 * time.Second
	r.share(ShareRequest{Apps: []string{"instagram"}, Kind: "story", Media: []uuid.UUID{video}})
	for range 2 {
		r.go1()
		r.want("queued", "")
	}
	r.go1()
	r.want("done", "")
	for i, m := range r.files.made {
		if m.Length != 50*time.Second || m.From != time.Duration(i)*50*time.Second {
			t.Errorf("part %d is %v from %v", i, m.Length, m.From)
		}
	}
	if len(r.files.made) != 3 || len(r.meta.of("INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH")) != 3 {
		t.Fatalf("%d parts", len(r.files.made))
	}
	r.feed.take(t, 1)
}

func TestPostsAreWhatEachAppTakes(t *testing.T) {
	r := newSocialRig(t)
	r.connect(r.me, "instagram")
	r.connect(r.me, "facebook")
	a, b, video := uuid.New(), uuid.New(), uuid.New()
	r.files.videos[video] = 20 * time.Second
	both := []string{"facebook", "instagram"}
	last := func(action string) map[string]any {
		t.Helper()
		all := r.meta.of(action)
		if len(all) == 0 {
			t.Fatalf("no %s in %+v", action, r.meta.calls)
		}
		return all[len(all)-1].args
	}
	post := func(kind, caption string, media ...uuid.UUID) []ShareView {
		t.Helper()
		v := r.share(ShareRequest{Apps: both, Kind: kind, Caption: caption, Media: media})
		r.go1()
		return v
	}

	post("post", "Olá #yo", a)
	if c := last("INSTAGRAM_POST_IG_USER_MEDIA"); r.meta.of("INSTAGRAM_POST_IG_USER_MEDIA")[0].args["caption"] != "Olá %23yo" || c["creation_id"] == nil {
		t.Errorf("one photo at instagram: %v", c)
	}
	if c := last("FACEBOOK_CREATE_MULTI_PHOTO_POST"); c["message"] != "Olá #yo" || c["page_id"] != "555001" || len(c["photo_urls"].([]string)) != 1 {
		t.Errorf("one photo at facebook: %v", c)
	}

	v := post("post", "#a", a, video, b)
	if c := last("INSTAGRAM_CREATE_CAROUSEL_CONTAINER"); c["caption"] != "#a" || len(c["child_image_urls"].([]string)) != 2 || len(c["child_video_urls"].([]string)) != 1 {
		t.Errorf("several at instagram: %v", c)
	}
	if v[0].App != "facebook" || v[0].Status != "failed" || v[0].Reason != "mixed" {
		t.Errorf("photos and videos at facebook: %+v", v)
	}

	post("reel", "", video)
	if c := r.meta.of("INSTAGRAM_POST_IG_USER_MEDIA"); c[len(c)-2].args["media_type"] != "REELS" {
		t.Errorf("a reel at instagram: %v", c[len(c)-2])
	}
	if c := last("FACEBOOK_PUBLISH_PAGE_REEL"); c["video_state"] != "PUBLISHED" || c["description"] != nil {
		t.Errorf("a reel at facebook: %v", c)
	}

	// Words alone are a post at one, and nothing at the other.
	v = post("post", "Só texto")
	if c := last("FACEBOOK_CREATE_POST"); c["message"] != "Só texto" || v[1].Reason != "needs_photo" {
		t.Errorf("words: %v %+v", c, v)
	}

	r.feed.items = nil
	v = post("story", "", video)
	if v[0].Reason != "video_story" || v[1].Status != "queued" {
		t.Errorf("a video story: %+v", v)
	}
	over := uuid.New()
	r.share(ShareRequest{Apps: both, Kind: "story", Overlay: &over})
	r.go1()
	if c := last("FACEBOOK_CREATE_PHOTO_POST"); c["published"] != false {
		t.Errorf("the photo of a story would be a post too: %v", c)
	}
	if c := last("FACEBOOK_PUBLISH_PAGE_PHOTO_STORY"); c["photo_id"] != "photo-1" || c["page_id"] != "555001" {
		t.Errorf("a story at facebook: %v", c)
	}
}

// Facebook has no way to say "this one, again": what may be out is left alone.
func TestWhatMayBeOutIsNotPublishedTwice(t *testing.T) {
	r := newSocialRig(t)
	r.connect(r.me, "facebook")
	photo := uuid.New()
	req := ShareRequest{Apps: []string{"facebook"}, Kind: "post", Media: []uuid.UUID{photo}}
	r.meta.fail["FACEBOOK_CREATE_MULTI_PHOTO_POST"] = []error{errors.New("timeout")}
	r.share(req)
	r.go1()
	r.want("failed", "unknown")
	it := r.feed.take(t, 1)[0]
	if _, body := it.Topic.Text(1, "", "pt"); it.Silent || !strings.Contains(body, "não foi possível confirmar") {
		t.Fatalf("%+v %q", it, body)
	}

	// The server stopped in the middle of it.
	r.share(req)
	r.exec(`UPDATE integration_shares SET reason = 'unknown', container = 'direct' WHERE user_id = $1 AND status = 'queued'`, r.me)
	r.go1()
	r.want("failed", "unknown")
	if n := len(r.meta.of("FACEBOOK_CREATE_MULTI")); n != 1 {
		t.Fatalf("%d tries", n)
	}
	r.feed.take(t, 1)

	// A limit is not a no, and a no is asked again a couple of times.
	r.meta.fail["FACEBOOK_CREATE_MULTI_PHOTO_POST"] = []error{connectors.ErrLater}
	r.share(req)
	r.go1()
	r.want("queued", "")
	r.go1()
	r.want("done", "")
	r.feed.take(t, 1)
	no := fmt.Errorf("%w: nope", connectors.ErrAction)
	r.meta.fail["FACEBOOK_CREATE_MULTI_PHOTO_POST"] = []error{no, no, no, no}
	r.share(req)
	for range 3 {
		r.go1()
	}
	r.want("failed", "refused")
	if _, body := r.feed.take(t, 1)[0].Topic.Text(1, "", "en"); body != "Your post was not published" {
		t.Errorf("push %q", body)
	}
}

func TestASharePutDownIsTakenUpAgain(t *testing.T) {
	r := newSocialRig(t)
	r.connect(r.me, "instagram")
	photo := uuid.New()
	r.share(ShareRequest{Apps: []string{"instagram"}, Kind: "post", Media: []uuid.UUID{photo}})
	due, err := r.svc.repo.DueShares(context.Background(), 10, shareLease)
	if err != nil || len(due) != 1 {
		t.Fatal(due, err)
	}
	if again, _ := r.svc.repo.DueShares(context.Background(), 10, shareLease); len(again) != 0 {
		t.Fatal("taken by two")
	}
	stopped, stop := context.WithCancel(context.Background())
	stop()
	r.svc.step(stopped, due[0])
	r.want("queued", "")
	r.go1()
	r.want("done", "")
	r.feed.take(t, 1)

	// A file in no format of theirs, and an account that is not there anymore.
	r.files.fail = ErrFileFormat
	r.share(ShareRequest{Apps: []string{"instagram"}, Kind: "post", Media: []uuid.UUID{photo}})
	r.go1()
	r.want("failed", "format")
	// One that cannot be read says so after a few tries, not after an hour.
	r.feed.take(t, 1)
	r.files.fail = errors.New("ffmpeg: exit status 1")
	r.share(ShareRequest{Apps: []string{"instagram"}, Kind: "story", Media: []uuid.UUID{photo}})
	for range 2 {
		r.go1()
		r.want("queued", "")
	}
	r.go1()
	r.want("failed", "format")
	r.files.fail = nil
	r.share(ShareRequest{Apps: []string{"instagram"}, Kind: "post", Media: []uuid.UUID{photo}})
	r.feed.take(t, 1)
	if err := r.svc.Disconnect(context.Background(), r.me, "instagram"); err != nil {
		t.Fatal(err)
	}
	r.want("failed", "disconnected")
	if v := r.share(ShareRequest{Apps: []string{"instagram"}, Kind: "post", Media: []uuid.UUID{photo}}); v[0].Reason != "disconnected" {
		t.Fatalf("%+v", v)
	}
	r.feed.take(t, 0)
}

// ── Messages ────────────────────────────────────────────────────────────────

func TestMessagesAreToldApartAndAnsweredWithin24Hours(t *testing.T) {
	r, ctx := newSocialRig(t), context.Background()
	r.meta.says("rui", "rui", "segredo antigo", 2*time.Hour)
	r.meta.says("eva", "eva", "há muito tempo", 72*time.Hour)
	r.connect(r.me, "instagram")

	// What was there before is in the list, and is not news.
	r.look("instagram")
	r.phones.take(t, 0)
	in := r.inbox()
	if len(in.Threads) != 2 || in.Unread != 0 || in.Threads[0].Name != "RUI" || in.Threads[0].App != "instagram" || in.Threads[0].ReplyUntil == nil || in.Threads[1].ReplyUntil != nil {
		t.Fatalf("inbox: %+v", in)
	}
	if left := time.Until(*in.Threads[0].ReplyUntil); left < 21*time.Hour || left > 22*time.Hour {
		t.Errorf("%v to answer a message of 2 hours ago", left)
	}

	r.meta.says("rui", "rui", "segredo novo", 0)
	r.meta.says("rui", "rui", "e outro", 0)
	r.look("instagram")
	p := r.phones.take(t, 1)[0]
	if p.title != "RUI · Instagram" || p.body != "" || read(p.data["sealed"]) != "e outro" || p.data["name"] != "RUI" || p.data["unread"] != "2" || p.data["thread_id"] == "" || p.category != "messages" || p.data["type"] != "inbox.message" || p.data["app"] != "instagram" || p.native {
		t.Fatalf("push: %+v", p)
	}
	r.look("instagram")
	r.phones.take(t, 0)
	// The first words are kept for the list, and only the phone opens them.
	var kept string
	if err := r.pool.QueryRow(ctx, `SELECT last_sealed FROM integration_threads WHERE user_id = $1 AND ref = 'c-rui'`, r.me).Scan(&kept); err != nil {
		t.Fatal(err)
	}
	if read(kept) != "e outro" || strings.Contains(kept, "outro") {
		t.Errorf("kept as %q", kept)
	}
	in = r.inbox()
	if in.Unread != 1 || in.Threads[0].Unread != 2 || in.Threads[0].Mine || read(in.Threads[0].Sealed) != "e outro" || read(in.Threads[1].Sealed) != "há muito tempo" {
		t.Fatalf("inbox: %+v", in)
	}

	id := in.Threads[0].ID
	page, err := r.svc.Thread(ctx, r.me, id, "")
	if err != nil || len(page.Messages) != 3 || page.Messages[0].Text != "segredo antigo" || page.Messages[2].Text != "e outro" || page.Messages[2].Mine || page.Thread.Unread != 0 || page.Open == "" {
		t.Fatalf("thread: %+v %v", page, err)
	}
	if r.inbox().Unread != 0 {
		t.Error("read, and still unread")
	}
	other := createUser(t, r.pool, "soc_"+uuid.NewString()[:8])
	if _, err := r.svc.Thread(ctx, other, id, ""); !errors.Is(err, ErrNotFound) {
		t.Fatalf("someone else's: %v", err)
	}
	if _, _, err := r.svc.Reply(ctx, other, id, ReplyRequest{Text: "olá"}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("someone else's: %v", err)
	}

	msg, th, err := r.svc.Reply(ctx, r.me, id, ReplyRequest{Text: " olá\nRui "})
	if err != nil || msg.Text != "olá\nRui" || !msg.Mine || !th.Mine || read(th.Sealed) != "olá Rui" {
		t.Fatalf("reply: %+v %+v %v", msg, th, err)
	}
	sent := r.meta.of("INSTAGRAM_SEND_TEXT_MESSAGE")
	if len(sent) != 1 || sent[0].args["recipient_id"] != "rui" || sent[0].args["text"] != "olá\nRui" {
		t.Fatalf("sent: %+v", sent)
	}
	for _, bad := range []string{"  ", strings.Repeat("é", 501)} {
		if _, _, err := r.svc.Reply(ctx, r.me, id, ReplyRequest{Text: bad}); !errors.Is(err, ErrInvalidText) {
			t.Errorf("%d bytes: %v", len(bad), err)
		}
	}

	// Too late: nothing is sent, until they write again.
	late := in.Threads[1].ID
	if _, _, err := r.svc.Reply(ctx, r.me, late, ReplyRequest{Text: "olá"}); !errors.Is(err, ErrWindowClosed) {
		t.Fatalf("after 72 hours: %v", err)
	}
	r.meta.says("eva", "eva", "ainda aí?", time.Minute)
	if _, _, err := r.svc.Reply(ctx, r.me, late, ReplyRequest{Text: "sim"}); err != nil {
		t.Fatalf("she wrote since: %v", err)
	}
	if n := len(r.meta.of("INSTAGRAM_SEND")); n != 2 {
		t.Fatalf("%d sent", n)
	}
	// Or when Instagram counts it differently.
	r.meta.fail["INSTAGRAM_SEND_TEXT_MESSAGE"] = []error{fmt.Errorf("%w: (#10) error_subcode 2534022", connectors.ErrAction), errors.New("timeout")}
	if _, _, err := r.svc.Reply(ctx, r.me, id, ReplyRequest{Text: "olá"}); !errors.Is(err, ErrWindowClosed) {
		t.Fatalf("Instagram said no: %v", err)
	}
	for _, th := range r.inbox().Threads {
		if th.ID == id && th.ReplyUntil != nil {
			t.Error("still open")
		}
	}
	if _, _, err := r.svc.Reply(ctx, r.me, late, ReplyRequest{Text: "olá"}); !errors.Is(err, ErrReplyUnknown) {
		t.Fatalf("no answer: %v", err)
	}
}

// Someone who never set up a phone has nothing to open them with: no words are
// kept nor told, and there is still a message.
func TestWithoutAPhoneNoWordsAreKept(t *testing.T) {
	r := newSocialRig(t)
	r.phones.keys = nil
	r.connect(r.me, "instagram")
	r.look("instagram")
	r.meta.says("rui", "rui", "segredo", 0)
	r.look("instagram")
	if told := r.phones.told + fmt.Sprint(r.phones.pushes); strings.Contains(told, "segredo") {
		t.Errorf("told: %s", told)
	}
	if p := r.phones.take(t, 1)[0]; p.title != "RUI · Instagram" || p.body != "Mensagem nova" || p.data["sealed"] != "" {
		t.Errorf("push: %+v", p)
	}
	if in := r.inbox(); in.Threads[0].Sealed != "" || in.Threads[0].Unread != 1 {
		t.Errorf("inbox: %+v", in)
	}
}

func TestAPageHasItsOwnMessages(t *testing.T) {
	r, ctx := newSocialRig(t), context.Background()
	r.meta.pages = append(r.meta.pages, Target{ID: "555002", Name: "Café"})
	r.connect(r.me, "facebook")
	if in := r.inbox(); len(in.Apps) != 0 {
		t.Fatalf("no page yet: %+v", in)
	}
	if _, err := r.svc.SetSocial(ctx, r.me, "facebook", SocialRequest{Page: &r.meta.pages[0]}); err != nil {
		t.Fatal(err)
	}
	r.look("facebook")
	r.phones.online = true
	r.meta.says("4421", "4421", "bom dia", 0)
	r.look("facebook")
	// Nothing on its way to a phone can be read before it gets there.
	if told := r.phones.told + fmt.Sprint(r.phones.pushes); !strings.Contains(told, `"sealed":"zs1.`) || strings.Contains(told, "bom dia") {
		t.Errorf("told: %s", told)
	}
	p := r.phones.take(t, 1)[0]
	if p.title != "4421 · Facebook" || p.body != "" || read(p.data["sealed"]) != "bom dia" || !p.native {
		t.Fatalf("push: %+v", p)
	}
	// The page's own answer, written there, is not a message to it.
	r.meta.says("4421", "555001", "bom dia!", 0)
	r.look("facebook")
	r.phones.take(t, 0)
	in := r.inbox()
	if in.Unread != 0 || !in.Threads[0].Mine || in.Apps[0].Account != "Loja da Ana" {
		t.Fatalf("inbox: %+v", in)
	}
	if n := len(r.meta.of("FACEBOOK_GET_CONVERSATION_MESSAGES")); n != 0 {
		t.Errorf("%d calls for what the list already said", n)
	}
	if _, _, err := r.svc.Reply(ctx, r.me, in.Threads[0].ID, ReplyRequest{Text: "até já"}); err != nil {
		t.Fatal(err)
	}
	if c := r.meta.of("FACEBOOK_SEND_MESSAGE")[0].args; c["messaging_type"] != "RESPONSE" || c["page_id"] != "555001" || c["tag"] != nil {
		t.Errorf("sent: %v", c)
	}

	// Many at once buzz once.
	for i := range 5 {
		r.meta.says(fmt.Sprintf("77%d", i), fmt.Sprintf("77%d", i), "olá", 0)
	}
	r.look("facebook")
	if p := r.phones.take(t, 1)[0]; p.title != "Facebook" || p.body != "5 conversas com mensagens novas" {
		t.Fatalf("push: %+v", p)
	}
	// Another page, other conversations.
	if _, err := r.svc.SetSocial(ctx, r.me, "facebook", SocialRequest{Page: &r.meta.pages[1]}); err != nil {
		t.Fatal(err)
	}
	if in := r.inbox(); len(in.Threads) != 0 {
		t.Fatalf("the other page's: %+v", in.Threads)
	}
	r.look("facebook")
	if _, err := r.svc.SetSocial(ctx, r.me, "facebook", SocialRequest{Inbox: no()}); err != nil {
		t.Fatal(err)
	}
	if in := r.inbox(); len(in.Threads) != 0 || len(in.Apps) != 0 {
		t.Fatalf("turned off: %+v", in)
	}
}

func TestLookingLeavesPeopleAlone(t *testing.T) {
	r, ctx := newSocialRig(t), context.Background()
	_, account := r.connect(r.me, "instagram")
	next := func() time.Duration {
		t.Helper()
		var at time.Time
		if err := r.pool.QueryRow(ctx, `SELECT look_at FROM integration_social WHERE user_id = $1`, r.me).Scan(&at); err != nil {
			t.Fatal(err)
		}
		return time.Until(at).Round(time.Minute)
	}
	r.look("instagram")
	if next() != 5*time.Minute {
		t.Errorf("the first time: %v", next())
	}
	r.look("instagram")
	if next() != 15*time.Minute {
		t.Errorf("nobody writes: %v", next())
	}
	r.meta.says("rui", "rui", "olá", 0)
	r.look("instagram")
	if next() != time.Minute {
		t.Errorf("someone is writing: %v", next())
	}
	due, err := r.svc.repo.DueLooks(ctx, 10, lookLease)
	if err != nil || slices.ContainsFunc(due, func(s socialRow) bool { return s.UserID == r.me }) {
		t.Fatalf("not its turn: %v %v", due, err)
	}
	r.exec(`UPDATE integration_social SET look_at = now() WHERE user_id = $1`, r.me)
	due, _ = r.svc.repo.DueLooks(ctx, 10, lookLease)
	again, _ := r.svc.repo.DueLooks(ctx, 10, lookLease)
	if len(due) != 1 || due[0].AccountLabel != "ana.pt" || len(again) != 0 {
		t.Fatalf("due: %+v, then %+v", due, again)
	}

	// Instagram lets nobody read them: the person is told, and it is asked less.
	no := fmt.Errorf("%w: missing permission", connectors.ErrAction)
	r.meta.fail["INSTAGRAM_LIST_ALL_CONVERSATIONS"] = []error{no, no, no}
	for range 3 {
		r.look("instagram")
	}
	if in := r.inbox(); !in.Apps[0].Refused || next() != 40*time.Minute {
		t.Errorf("refused: %+v, next in %v", in.Apps, next())
	}
	r.look("instagram")
	if in := r.inbox(); in.Apps[0].Refused {
		t.Error("it works again")
	}

	// And an account that ended is said so once.
	r.feed.items = nil
	r.fake.End(account)
	r.look("instagram")
	r.feed.take(t, 1)
	if v, _ := r.svc.one(ctx, r.me, "instagram"); v.Connection.Status != "expired" || v.Social != nil || len(r.inbox().Threads) != 0 {
		t.Errorf("ended: %+v", v)
	}
	// Linked again, what was chosen is still there.
	r.connect(r.me, "instagram")
	r.look("instagram")
	r.phones.pushes = nil
	if in := r.inbox(); len(in.Threads) != 1 || in.Unread != 0 {
		t.Errorf("back: %+v", in)
	}
}

// What is kept of a conversation goes 30 days after its last message, and does
// not come back until someone writes in it again.
func TestAnOldConversationIsForgotten(t *testing.T) {
	r, ctx := newSocialRig(t), context.Background()
	r.connect(r.me, "instagram")
	r.look("instagram")
	r.meta.says("rui", "rui", "olá", 0)
	r.meta.says("eva", "eva", "bom dia", 0)
	r.look("instagram")
	name := func() string {
		t.Helper()
		in := r.inbox()
		if len(in.Threads) != 1 {
			t.Fatalf("threads: %+v", in.Threads)
		}
		return in.Threads[0].Name
	}
	var rui string
	if err := r.pool.QueryRow(ctx, `
		UPDATE integration_threads SET last_at = now() - interval '29 days', updated_at = now() - interval '29 days'
		WHERE user_id = $1 AND ref LIKE '%rui%' RETURNING person_name`, r.me).Scan(&rui); err != nil {
		t.Fatal(err)
	}
	r.svc.forgetThreads(ctx)
	if in := r.inbox(); len(in.Threads) != 2 {
		t.Fatalf("29 days is not 30: %+v", in.Threads)
	}
	r.exec(`UPDATE integration_threads SET last_at = now() - interval '31 days' WHERE user_id = $1 AND person_name = $2`, r.me, rui)
	r.svc.forgetThreads(ctx)
	if left := name(); left == rui {
		t.Fatalf("%q is still here", left)
	}
	for i := range r.meta.chats["rui"] {
		r.meta.chats["rui"][i].at = time.Now().Add(-31 * 24 * time.Hour)
	}
	r.look("instagram")
	if left := name(); left == rui {
		t.Fatalf("%q came back", left)
	}
	r.meta.says("rui", "rui", "ainda aí?", 0)
	r.look("instagram")
	if in := r.inbox(); len(in.Threads) != 2 {
		t.Fatalf("someone wrote again: %+v", in.Threads)
	}
}

// A conversation is kept like one of here: on top, quiet, put away, or out of
// the list with all of its app.
func TestAConversationIsKeptLikeOneOfHere(t *testing.T) {
	r, ctx := newSocialRig(t), context.Background()
	r.connect(r.me, "instagram")
	r.look("instagram")
	r.meta.says("rui", "rui", "olá", 4*time.Second)
	r.look("instagram")
	r.phones.take(t, 1)
	id := r.inbox().Threads[0].ID
	yes, not := true, false
	keep := func(req ThreadRequest) ThreadView {
		t.Helper()
		v, err := r.svc.Keep(ctx, r.me, id, req)
		if err != nil {
			t.Fatal(err)
		}
		return v
	}
	if v := keep(ThreadRequest{Pinned: &yes}); v.PinnedAt == nil || v.Muted || v.Archived || read(v.Sealed) != "olá" {
		t.Fatalf("pinned: %+v", v)
	}
	if v := keep(ThreadRequest{Muted: &yes}); v.PinnedAt == nil || !v.Muted {
		t.Fatalf("muted: %+v", v)
	}
	// Quiet: counted, and never pushed nor shown over the screen.
	r.phones.online = true
	r.meta.says("rui", "rui", "estás?", 2*time.Second)
	r.look("instagram")
	if slices.Contains(r.phones.events, "inbox.message") || !slices.Contains(r.phones.events, "inbox.changed") {
		t.Errorf("events: %v", r.phones.events)
	}
	r.phones.take(t, 0)
	if in := r.inbox(); in.Unread != 1 || in.Threads[0].Unread != 2 || in.Threads[0].PinnedAt == nil || !in.Threads[0].Muted {
		t.Fatalf("after a message: %+v", in)
	}
	if v := keep(ThreadRequest{Archived: &yes, Pinned: &not}); !v.Archived || v.PinnedAt != nil || !v.Muted {
		t.Fatalf("archived: %+v", v)
	}
	if in := r.inbox(); in.Unread != 0 || len(in.Threads) != 1 {
		t.Fatalf("archived: %+v", in)
	}
	keep(ThreadRequest{Archived: &not, Muted: &not})
	r.meta.says("rui", "rui", "?", 0)
	r.look("instagram")
	if !slices.Contains(r.phones.events, "inbox.message") {
		t.Errorf("events: %v", r.phones.events)
	}
	r.phones.take(t, 1)
	other := createUser(t, r.pool, "soc_"+uuid.NewString()[:8])
	if _, err := r.svc.Keep(ctx, other, id, ThreadRequest{Pinned: &yes}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("someone else's: %v", err)
	}

	v, err := r.svc.SetSocial(ctx, r.me, "instagram", SocialRequest{InChats: &not})
	if err != nil || v.Social.InChats || !v.Social.Inbox {
		t.Fatalf("hidden: %+v %v", v.Social, err)
	}
	if in := r.inbox(); in.Apps[0].InChats || len(in.Threads) != 1 {
		t.Fatalf("hidden: %+v", in)
	}
}

func TestAConversationShowsAllThatWasSent(t *testing.T) {
	r, ctx := newSocialRig(t), context.Background()
	r.connect(r.me, "instagram")
	for i := range 30 {
		r.meta.says("rui", "rui", fmt.Sprintf("n%d", i), time.Hour-time.Duration(i)*time.Minute)
	}
	mine := r.meta.sends("rui", "178414", "a minha", 20*time.Minute, map[string]any{"reactions": map[string]any{"data": []map[string]any{
		{"reaction": "love", "emoji": "love", "users": []map[string]any{{"id": "rui", "username": "rui"}, {"id": "178414", "username": "ana.pt"}}},
	}}})
	r.meta.sends("rui", "rui", "", 10*time.Minute, map[string]any{
		"attachments": map[string]any{"data": []map[string]any{{"image_data": map[string]any{"url": "https://lookaside.fbsbx.com/a.jpg?x=1&y=2", "width": 1080, "height": 720}}}},
		"reply_to":    map[string]any{"mid": mine},
	})
	r.meta.sends("rui", "rui", "", 9*time.Minute, map[string]any{
		"attachments": map[string]any{"data": []map[string]any{{"video_data": map[string]any{"url": "https://evil.example/v.mp4", "width": 10, "height": 20}}}},
	})
	r.meta.sends("rui", "rui", "adoro", 8*time.Minute, map[string]any{"story": map[string]any{"mention": map[string]any{"id": "1", "link": "https://www.instagram.com/stories/ana.pt/1"}}})
	r.look("instagram")
	in := r.inbox()
	if in.Threads[0].Kind != "" || read(in.Threads[0].Sealed) != "adoro" {
		t.Errorf("list: %+v", in.Threads[0])
	}
	id := in.Threads[0].ID
	page, err := r.svc.Thread(ctx, r.me, id, "")
	if err != nil || len(page.Messages) != 25 || page.Next == "" {
		t.Fatalf("%d messages, next %q: %v", len(page.Messages), page.Next, err)
	}
	if page.Can != (abilities{Quote: true, React: true, Photo: true}) {
		t.Errorf("can: %+v", page.Can)
	}
	got := page.Messages[21:]
	if m := got[0]; !m.Mine || !slices.Equal(m.Reactions, []ReactionView{{Emoji: "❤️"}, {Emoji: "❤️", Mine: true}}) {
		t.Errorf("mine: %+v", m)
	}
	if m := got[1]; m.Attachment != "photo" || m.URL != "https://lookaside.fbsbx.com/a.jpg?x=1&y=2" || m.Width != 1080 || m.Height != 720 || m.ReplyTo != mine {
		t.Errorf("photo: %+v", m)
	}
	if m := got[2]; m.Attachment != "video" || m.URL != "" {
		t.Errorf("an address of nobody we know reached the app: %+v", m)
	}
	if m := got[3]; m.Attachment != "story_mention" || m.Text != "adoro" || m.URL == "" {
		t.Errorf("mention: %+v", m)
	}
	older, err := r.svc.Thread(ctx, r.me, id, page.Next)
	if err != nil || len(older.Messages) != 9 || older.Next != "" || older.Messages[0].Text != "n0" || older.Messages[8].Text != "n8" {
		t.Fatalf("older: %+v %v", older, err)
	}
	if last := r.inbox().Threads[0]; read(last.Sealed) != "adoro" {
		t.Errorf("an older page became the last message: %+v", last)
	}

	// An account that is refused the rest still shows the words.
	r.meta.fail["INSTAGRAM_LIST_ALL_MESSAGES"] = []error{fmt.Errorf("%w: (#100) Tried accessing nonexisting field", connectors.ErrAction)}
	if page, err = r.svc.Thread(ctx, r.me, id, ""); err != nil || len(page.Messages) != 25 || len(page.Messages[21].Reactions) != 0 || page.Messages[22].Attachment != "photo" {
		t.Fatalf("without the rest: %v", err)
	}
}

func TestAPhotoAQuoteAndAnEmojiGoOut(t *testing.T) {
	r, ctx := newSocialRig(t), context.Background()
	r.connect(r.me, "instagram")
	r.meta.says("rui", "rui", "olá", time.Minute)
	r.look("instagram")
	id := r.inbox().Threads[0].ID
	first := r.meta.chats["rui"][0].id

	photo := uuid.New()
	m, th, err := r.svc.Reply(ctx, r.me, id, ReplyRequest{Media: &photo})
	if err != nil || m.Attachment != "photo" || th.Kind != "photo" || th.Sealed != "" {
		t.Fatalf("photo: %+v %+v %v", m, th, err)
	}
	address := r.meta.of("INSTAGRAM_SEND_IMAGE")[0].args["image_url"].(string)
	if code, body := fetch(t, r.svc, address); code != http.StatusOK || body != "a picture" {
		t.Fatalf("%s: %d %q", address, code, body)
	}
	if made := r.files.made[len(r.files.made)-1]; !made.Whole {
		t.Errorf("made as %+v", made)
	}
	if left := time.Until(r.files.drop[photo]); left < 50*time.Minute || left > time.Hour {
		t.Errorf("the original goes in %v", left)
	}
	// Tidying leaves it while it can be fetched, and not longer.
	r.svc.tidyShares(ctx)
	if code, _ := fetch(t, r.svc, address); code != http.StatusOK {
		t.Fatalf("tidied too soon: %d", code)
	}
	r.exec(`UPDATE integration_sends SET until = now() - interval '1 second' WHERE user_id = $1`, r.me)
	if code, _ := fetch(t, r.svc, address); code != http.StatusNotFound {
		t.Fatalf("still there: %d", code)
	}

	if _, _, err := r.svc.Reply(ctx, r.me, id, ReplyRequest{Text: "sim", ReplyTo: first}); err != nil {
		t.Fatal(err)
	}
	if c := r.meta.of("INSTAGRAM_SEND_TEXT_MESSAGE")[0].args; c["reply_to_message_id"] != first {
		t.Errorf("sent: %v", c)
	}
	for _, emoji := range []string{"🔥", ""} {
		if err := r.svc.React(ctx, r.me, id, ReactRequest{Message: first, Emoji: emoji}); err != nil {
			t.Fatal(err)
		}
	}
	calls := r.meta.of("INSTAGRAM_REACT_TO_MESSAGE")
	if len(calls) != 2 || calls[0].args["action"] != "react" || calls[0].args["reaction"] != "🔥" || calls[1].args["action"] != "unreact" || calls[1].args["reaction"] != nil {
		t.Fatalf("reactions: %+v", calls)
	}
	if err := r.svc.React(ctx, r.me, id, ReactRequest{Message: first, Emoji: "love"}); !errors.Is(err, ErrInvalidText) {
		t.Errorf("a word: %v", err)
	}
	video := uuid.New()
	r.files.videos[video] = time.Second
	if _, _, err := r.svc.Reply(ctx, r.me, id, ReplyRequest{Media: &video}); !errors.Is(err, ErrFileFormat) {
		t.Errorf("a video: %v", err)
	}
	if _, _, err := r.svc.Reply(ctx, r.me, id, ReplyRequest{Media: &photo, Text: "e isto"}); !errors.Is(err, ErrInvalidText) {
		t.Errorf("both: %v", err)
	}
}
