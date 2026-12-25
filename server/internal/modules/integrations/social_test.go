package integrations

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/connectors"
)

// ── A pretend Meta ──────────────────────────────────────────────────────────

type said2 struct {
	id, from, text string
	at             time.Time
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
		return ok(map[string]any{"data": lines})
	}
	return ok(map[string]any{"id": "done", "message_id": "m-sent"})
}

func (m *meta) says(who, from, text string, ago time.Duration) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.chats[who] = append(m.chats[who], said2{id: uuid.NewString(), from: from, text: text, at: time.Now().Add(-ago)})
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

func (p *phones) PublishJSON(_ []uuid.UUID, typ, _ string, _ any) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.events = append(p.events, typ)
}
func (p *phones) Online(uuid.UUID) bool                        { return p.online }
func (p *phones) UserLocale(context.Context, uuid.UUID) string { return p.locale }

func (p *phones) take(t *testing.T, n int) []buzz {
	t.Helper()
	got := p.pushes
	p.pushes, p.events = nil, nil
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
	r := &socialRig{
		rig: newRig(t), meta: &meta{t: t, chats: map[string][]said2{}, fail: map[string][]error{}, pages: []Target{{ID: "555001", Name: "Loja da Ana"}}},
		files: &fakeFiles{videos: map[uuid.UUID]time.Duration{}, gone: map[uuid.UUID]bool{}}, phones: &phones{locale: "pt"},
	}
	r.fake.Answer = r.meta.answer
	r.svc.WithSocial(Social{Files: r.files, Dir: t.TempDir(), PublicURL: "https://api.example.com/api", Push: r.phones, Live: r.phones, Locales: r.phones, Every: 5 * time.Minute})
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
	if _, body := it.Topic.Text(1, "", "pt"); it.Silent || !strings.Contains(body, "pode não ter saído") {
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
	if p.title != "Instagram · RUI" || p.body != "2 mensagens novas. Tens 24 horas para responder" || p.category != "messages" || p.data["type"] != "inbox.message" || p.data["app"] != "instagram" || p.native {
		t.Fatalf("push: %+v", p)
	}
	r.look("instagram")
	r.phones.take(t, 0)
	// Nobody asked what was said, and it is written nowhere.
	for _, c := range r.meta.of("INSTAGRAM_LIST_ALL") {
		if strings.Contains(c.args["fields"].(string), "message,") {
			t.Errorf("asked for the words: %v", c.args)
		}
	}
	in = r.inbox()
	if in.Unread != 1 || in.Threads[0].Unread != 2 || in.Threads[0].Mine {
		t.Fatalf("inbox: %+v", in)
	}

	id := in.Threads[0].ID
	page, err := r.svc.Thread(ctx, r.me, id)
	if err != nil || len(page.Messages) != 3 || page.Messages[0].Text != "segredo antigo" || page.Messages[2].Text != "e outro" || page.Messages[2].Mine || page.Thread.Unread != 0 || page.Open == "" {
		t.Fatalf("thread: %+v %v", page, err)
	}
	if r.inbox().Unread != 0 {
		t.Error("read, and still unread")
	}
	other := createUser(t, r.pool, "soc_"+uuid.NewString()[:8])
	if _, err := r.svc.Thread(ctx, other, id); !errors.Is(err, ErrNotFound) {
		t.Fatalf("someone else's: %v", err)
	}
	if _, _, err := r.svc.Reply(ctx, other, id, "olá"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("someone else's: %v", err)
	}

	msg, th, err := r.svc.Reply(ctx, r.me, id, " olá\nRui ")
	if err != nil || msg.Text != "olá\nRui" || !msg.Mine || !th.Mine {
		t.Fatalf("reply: %+v %+v %v", msg, th, err)
	}
	sent := r.meta.of("INSTAGRAM_SEND_TEXT_MESSAGE")
	if len(sent) != 1 || sent[0].args["recipient_id"] != "rui" || sent[0].args["text"] != "olá\nRui" {
		t.Fatalf("sent: %+v", sent)
	}
	for _, bad := range []string{"  ", strings.Repeat("é", 501)} {
		if _, _, err := r.svc.Reply(ctx, r.me, id, bad); !errors.Is(err, ErrInvalidText) {
			t.Errorf("%d bytes: %v", len(bad), err)
		}
	}

	// Too late: nothing is sent, until they write again.
	late := in.Threads[1].ID
	if _, _, err := r.svc.Reply(ctx, r.me, late, "olá"); !errors.Is(err, ErrWindowClosed) {
		t.Fatalf("after 72 hours: %v", err)
	}
	r.meta.says("eva", "eva", "ainda aí?", time.Minute)
	if _, _, err := r.svc.Reply(ctx, r.me, late, "sim"); err != nil {
		t.Fatalf("she wrote since: %v", err)
	}
	if n := len(r.meta.of("INSTAGRAM_SEND")); n != 2 {
		t.Fatalf("%d sent", n)
	}
	// Or when Instagram counts it differently.
	r.meta.fail["INSTAGRAM_SEND_TEXT_MESSAGE"] = []error{fmt.Errorf("%w: (#10) error_subcode 2534022", connectors.ErrAction), errors.New("timeout")}
	if _, _, err := r.svc.Reply(ctx, r.me, id, "olá"); !errors.Is(err, ErrWindowClosed) {
		t.Fatalf("Instagram said no: %v", err)
	}
	for _, th := range r.inbox().Threads {
		if th.ID == id && th.ReplyUntil != nil {
			t.Error("still open")
		}
	}
	if _, _, err := r.svc.Reply(ctx, r.me, late, "olá"); !errors.Is(err, ErrReplyUnknown) {
		t.Fatalf("no answer: %v", err)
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
	p := r.phones.take(t, 1)[0]
	if p.title != "Facebook · 4421" || p.body != "Mensagem nova. Tens 24 horas para responder" || !p.native {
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
	if _, _, err := r.svc.Reply(ctx, r.me, in.Threads[0].ID, "até já"); err != nil {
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
