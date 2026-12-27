package server

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"
)

// What the token of a computer opens. It is written down here a second time, and
// not taken from the routes: a route that comes to that group by mistake has to be
// looked at by somebody.
var forComputers = []string{
	"GET /api/creators/computers/this", "DELETE /api/creators/computers/this",
	"POST /api/creators/uploads", "PUT /api/creators/uploads/:id/files/:sha256", "POST /api/creators/uploads/:id/complete",
	"GET /api/creators/creations", "GET /api/creators/creations/:id", "POST /api/creators/creations/:id/listed",
	"POST /api/creators/versions/:build/withdraw", "POST /api/creators/versions/:build/publish",
	"GET /api/creators/creations/:id/testers", "POST /api/creators/creations/:id/testers", "DELETE /api/creators/creations/:id/testers/:user_id",
	"GET /api/creators/creations/:id/invites", "POST /api/creators/creations/:id/invites", "DELETE /api/creators/creations/:id/invites/:code",
	"GET /api/creators/creations/:id/errors", "GET /api/creators/creations/:id/feedback", "GET /api/creators/creations/:id/feedback/:comment/picture",
	"GET /api/creators/creations/:id/stats",
	"POST /api/creators/dev", "GET /api/creators/dev", "GET /api/creators/dev/:session/events", "DELETE /api/creators/dev/:session",
}

// What anybody may ask, with a token or without one.
var forAnybody = regexp.MustCompile(`^(GET /(z|m|g|_zwo|a|i|c|b|l|p|s|u|\.well-known)(/|$)|GET /api/(health|ready|live)|POST /api/auth/|(GET|HEAD) /api/integrations/shared/|GET /api/creations/(revoked|keys)$|GET /api/calendar/feed/:file$|POST /api/creators/login(/poll)?$)`)

func TestTheTokenOfAComputerOpensNothingElse(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	routes := w.srv.router.(*gin.Engine).Routes()
	opened := []string{}
	params := regexp.MustCompile(`[:*][a-z_0-9]+`)
	// The one that signs the computer out is asked last.
	slices.SortStableFunc(routes, func(a, b gin.RouteInfo) int {
		last := func(r gin.RouteInfo) int {
			if r.Method == "DELETE" && r.Path == "/api/creators/computers/this" {
				return 1
			}
			return 0
		}
		return last(a) - last(b)
	})
	asked := 0
	for _, r := range routes {
		name := r.Method + " " + r.Path
		if forAnybody.MatchString(name) {
			continue
		}
		asked++
		path := params.ReplaceAllString(r.Path, uuid.NewString())
		if a := ana.cli(r.Method, path, map[string]any{}); a.Status != http.StatusUnauthorized {
			opened = append(opened, name)
		}
	}
	if asked < 300 {
		t.Fatalf("only %d routes were asked", asked)
	}
	want := slices.Clone(forComputers)
	slices.Sort(want)
	slices.Sort(opened)
	if !slices.Equal(want, opened) {
		t.Fatalf("the token of a computer opens\n%s\nand should open\n%s", strings.Join(opened, "\n"), strings.Join(want, "\n"))
	}
	// It is signed out now, and opens nothing at all.
	ana.cli("GET", "/api/creators/creations", nil).says(401, "invalid_token")
}

func TestATokenIsOnlyWhatItIs(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	token := strings.TrimPrefix(ana.token, "Creator ")
	if !regexp.MustCompile(`^zwc_[A-Za-z0-9_-]{43}$`).MatchString(token) {
		t.Fatalf("a token = %q", token)
	}
	if n := w.one(`SELECT COUNT(*) FROM creator_computers WHERE token_hash = sha256($1::bytea)`, []byte(token)); n != 1 {
		t.Fatal("the token is not kept as its hash")
	}
	const mine = "/api/creators/creations"
	for name, auth := range map[string]string{
		"as a person's": "Bearer " + token, "a person's as a computer's": "Creator " + strings.TrimPrefix(ana.auth, "Bearer "), "another": "Creator zwc_" + strings.Repeat("A", 43),
		"cut": "Creator " + token[:46], "longer": "Creator " + token + "A", "nothing": "Creator ", "small letters": "creator " + token, "none": "",
	} {
		if a := w.call(auth, "GET", mine, nil); a.Status != 401 {
			t.Errorf("%s = %d", name, a.Status)
		}
	}
	if _, res, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(w.url, "http")+"/api/ws", http.Header{"Authorization": {ana.token}}); err == nil || res.StatusCode != 401 {
		t.Error("the token of a computer opens the socket")
	}

	var list struct {
		Items []struct {
			ID         uuid.UUID
			Name       string
			LastUsedAt *string `json:"last_used_at"`
		}
	}
	ana.cli("GET", mine, nil).is(200)
	ana.call("GET", "/api/creators/computers", nil).is(200).into(&list)
	if len(list.Items) != 1 || list.Items[0].Name != "the laptop of Ana" || list.Items[0].LastUsedAt == nil {
		t.Fatalf("the computers = %+v", list)
	}
	// Somebody else cannot sign it out, and whoever it is can.
	bento := w.maker("Bento")
	bento.call("DELETE", "/api/creators/computers/"+list.Items[0].ID.String(), nil).says(404, "not_found")
	ana.cli("GET", mine, nil).is(200)
	ana.call("DELETE", "/api/creators/computers/"+list.Items[0].ID.String(), nil).is(204)
	ana.cli("GET", mine, nil).says(401, "invalid_token")
}

func (w *world) asks(name string, headers ...string) (code, secret string) {
	w.t.Helper()
	var asked struct {
		Code, Secret, Link string
		ExpiresIn          int `json:"expires_in"`
		Interval           int
	}
	if len(headers) == 0 {
		headers = []string{"X-Forwarded-For", anAddress()}
	}
	w.call("", "POST", "/api/creators/login", map[string]string{"name": name}, headers...).is(200).into(&asked)
	if !regexp.MustCompile(`^[2-9A-Z]{4}-[2-9A-Z]{4}$`).MatchString(asked.Code) || len(asked.Secret) != 43 || asked.ExpiresIn != 600 || asked.Interval != 2 || asked.Link != "https://zwosocial.com/z/login/"+asked.Code {
		w.t.Fatalf("a login = %+v", asked)
	}
	return asked.Code, asked.Secret
}

func (w *world) poll(secret string) answer {
	w.t.Helper()
	return w.call("", "POST", "/api/creators/login/poll", map[string]string{"secret": secret}, "X-Forwarded-For", anAddress())
}

func TestACodeCannotBeGuessed(t *testing.T) {
	w := whole(t)
	ana, bento := w.maker("Ana"), w.maker("Bento")
	code, secret := w.asks("um portátil")
	// The first half is right: whoever tries has five goes at the second.
	for i := range 5 {
		wrong := code[:5] + strings.Repeat(string("23456"[i]), 4)
		if wrong == code {
			continue
		}
		bento.call("POST", "/api/creators/login/"+wrong, map[string]bool{"allow": true}).says(404, "not_found")
	}
	ana.call("GET", "/api/creators/login/"+code, nil).says(404, "not_found")
	ana.call("POST", "/api/creators/login/"+code, map[string]bool{"allow": true}).says(404, "not_found")
	w.poll(secret).says(410, "expired")

	// And whoever goes through many codes is stopped too, right ones and all.
	kieza := w.maker("Kieza")
	last := 0
	for _, letter := range "ABCDEFGHJKMN" {
		last = kieza.call("GET", fmt.Sprintf("/api/creators/login/%c222-2222", letter), nil).Status
	}
	if last != 429 {
		t.Fatalf("the twelfth wrong code = %d", last)
	}
	for _, raw := range []string{"", "AAAA", "O0O0-1I1I", "K7QD-93FM-1", "%00"} {
		if a := ana.call("GET", "/api/creators/login/"+raw, nil); a.Status != 404 && a.Status != 400 {
			t.Errorf("the code %q = %d", raw, a.Status)
		}
	}
}

func TestSigningInFromAComputer(t *testing.T) {
	w := whole(t)
	ana, bento := w.maker("Ana"), w.maker("Bento")
	house, elsewhere := "41.63.10.7", "8.8.8.8"

	code, secret := w.asks("portátil\u202e da\n\tAna \u200b"+strings.Repeat("x", 100), "X-Forwarded-For", house)
	w.poll(secret).is(202)
	var asking struct {
		Name        string
		SameNetwork bool `json:"same_network"`
	}
	ana.person.call("GET", "/api/creators/login/"+strings.ToLower(strings.ReplaceAll(code, "-", " ")), nil, "X-Forwarded-For", "41.63.10.200").is(200).into(&asking)
	if !strings.HasPrefix(asking.Name, "portátil da Ana xxx") || len([]rune(asking.Name)) != 60 || !asking.SameNetwork {
		t.Fatalf("what asks = %+v", asking)
	}
	ana.person.call("GET", "/api/creators/login/"+code, nil, "X-Forwarded-For", elsewhere).is(200).into(&asking)
	if asking.SameNetwork {
		t.Fatal("another network passes for the same")
	}

	// Somebody who is no creator lets nobody in, and a yes has to be said.
	zuri := w.person("Zuri", "ios")
	zuri.call("POST", "/api/creators/login/"+code, map[string]bool{"allow": true}).says(403, "not_creator")
	ana.person.call("POST", "/api/creators/login/"+code, map[string]any{}).says(400, "invalid_request")

	// Two who say yes at once: it is one of them.
	var wg sync.WaitGroup
	yes := make([]int, 2)
	for i, who := range []maker{ana, bento} {
		wg.Add(1)
		go func() {
			defer wg.Done()
			yes[i] = who.person.call("POST", "/api/creators/login/"+code, map[string]bool{"allow": true}).Status
		}()
	}
	wg.Wait()
	slices.Sort(yes)
	if !slices.Equal(yes, []int{204, 404}) {
		t.Fatalf("two yeses at once = %v", yes)
	}

	// And many polls at once get one token.
	got := make(chan int, 10)
	for range 10 {
		wg.Add(1)
		go func() { defer wg.Done(); got <- w.poll(secret).Status }()
	}
	wg.Wait()
	close(got)
	tokens := 0
	for status := range got {
		if status == 200 {
			tokens++
		} else if status != 410 {
			t.Errorf("a poll after the token = %d", status)
		}
	}
	if tokens != 1 {
		t.Fatalf("one yes gave %d tokens", tokens)
	}

	code, secret = w.asks("outro")
	ana.person.call("POST", "/api/creators/login/"+code, map[string]bool{"allow": false}).is(204)
	w.poll(secret).says(403, "denied")
	ana.person.call("POST", "/api/creators/login/"+code, map[string]bool{"allow": true}).says(404, "not_found")

	// It is over in ten minutes, answered or not.
	code, secret = w.asks("tarde")
	w.exec(`UPDATE creator_logins SET expires_at = NOW() - INTERVAL '1 second' WHERE name = 'tarde'`)
	ana.person.call("GET", "/api/creators/login/"+code, nil).says(404, "not_found")
	w.poll(secret).says(410, "expired")
	code, secret = w.asks("tarde demais")
	ana.person.call("POST", "/api/creators/login/"+code, map[string]bool{"allow": true}).is(204)
	w.exec(`UPDATE creator_logins SET expires_at = NOW() - INTERVAL '1 second' WHERE name = 'tarde demais'`)
	w.poll(secret).says(410, "expired")
	w.poll("short").says(410, "expired")
	w.poll(strings.Repeat("A", 43)).says(410, "expired")
	if n := w.one(`SELECT COUNT(*) FROM creator_logins WHERE name = 'outro' AND (second_hash IS NULL OR octet_length(second_hash) <> 32 OR octet_length(secret_hash) <> 32)`); n != 0 {
		t.Fatal("a code or a secret is kept as it is")
	}
}

func TestAskingToSignInIsLimitedByAddress(t *testing.T) {
	w := whole(t)
	for i := range 21 {
		a := w.call("", "POST", "/api/creators/login", map[string]string{"name": "x"}, "X-Forwarded-For", "203.0.113.9")
		if want := 200; i < 20 && a.Status != want {
			t.Fatalf("login %d = %d", i+1, a.Status)
		} else if i == 20 && a.Status != 429 {
			t.Fatalf("login 21 = %d", a.Status)
		}
	}
	w.asks("de outro lado")
}

func TestTooManyComputers(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	w.exec(`INSERT INTO creator_computers (creator_id, name, token_hash) SELECT id, 'n' || n, gen_random_bytes(32) FROM creators, generate_series(1, 18) AS n WHERE user_id = $1`, ana.id)
	ana.computer("the twentieth")
	code, _ := w.asks("one too many")
	ana.person.call("POST", "/api/creators/login/"+code, map[string]bool{"allow": true}).says(409, "too_many")
}

func TestBecomingACreator(t *testing.T) {
	w := whole(t)
	p := w.person("Ana", "android")
	join := func(p person, more map[string]any) answer {
		body := map[string]any{"handle": "h" + uuid.NewString()[:8], "name": "Ana", "terms": 1}
		for k, v := range more {
			body[k] = v
		}
		return p.call("POST", "/api/creators/me", body)
	}
	for name, c := range map[string]struct {
		more map[string]any
		says string
	}{
		"no handle": {map[string]any{"handle": ""}, "invalid_handle"}, "with accents": {map[string]any{"handle": "anà"}, "invalid_handle"}, "too short": {map[string]any{"handle": "ab"}, "invalid_handle"},
		"with a dot": {map[string]any{"handle": "ana.zwo"}, "invalid_handle"}, "ours": {map[string]any{"handle": "zwo-oficial"}, "invalid_handle"}, "ours too": {map[string]any{"handle": "equipa-zwo"}, "invalid_handle"},
		"no name": {map[string]any{"name": " "}, "invalid_request"}, "a long name": {map[string]any{"name": strings.Repeat("a", 41)}, "invalid_request"}, "a name that turns": {map[string]any{"name": "Ana\u202e"}, "invalid_request"},
		"our name": {map[string]any{"name": "Zwo Oficial"}, "invalid_request"}, "not https": {map[string]any{"site": "http://exemplo.ao"}, "invalid_request"}, "a program": {map[string]any{"site": "javascript:alert(1)"}, "invalid_request"},
		"a house": {map[string]any{"site": "https://192.168.1.1/"}, "invalid_request"}, "with a password": {map[string]any{"site": "https://a:b@exemplo.ao"}, "invalid_request"},
		"without the rules": {map[string]any{"terms": 0}, "terms_changed"}, "a long about": {map[string]any{"about": strings.Repeat("a", 301)}, "invalid_request"},
	} {
		if a := join(p, c.more); a.Status < 400 || a.Status >= 500 {
			t.Errorf("%s = %d %s", name, a.Status, a.Raw)
		} else {
			a.says(a.Status, c.says)
		}
	}
	handle := "h" + uuid.NewString()[:8]
	join(p, map[string]any{"handle": strings.ToUpper(handle)}).is(201)
	join(p, nil).says(409, "already_creator")
	other := w.person("Bento", "ios")
	join(other, map[string]any{"handle": handle}).says(409, "handle_taken")

	// Two at once for the same handle: one of them gets it.
	handle = "h" + uuid.NewString()[:8]
	people := []person{w.person("Um", "ios"), w.person("Dois", "ios"), w.person("Tres", "ios")}
	got := make([]int, len(people))
	var wg sync.WaitGroup
	for i, p := range people {
		wg.Add(1)
		go func() { defer wg.Done(); got[i] = join(p, map[string]any{"handle": handle}).Status }()
	}
	wg.Wait()
	slices.Sort(got)
	if !slices.Equal(got, []int{201, 409, 409}) {
		t.Fatalf("three for one handle = %v", got)
	}

	// The account is said nowhere in what others see.
	seen := string(other.call("GET", "/api/creators/by/"+handle, nil).is(200).Raw)
	for _, p := range people {
		if strings.Contains(seen, p.id.String()) || strings.Contains(seen, p.name) {
			t.Fatalf("the page of a creator says whose it is: %s", seen)
		}
	}
}

// The picture of a creator has to be one that they sent, and then anybody may see it.
func TestThePictureOfACreator(t *testing.T) {
	w := whole(t)
	ana, bento := w.maker("Ana"), w.person("Bento", "ios")
	picture := func(owner person, kind string) uuid.UUID {
		id := uuid.New()
		w.exec(`INSERT INTO media_objects (id, owner_id, kind, mime_type, size_bytes, storage_path, original_name, expires_at) VALUES ($1, $2, $3, 'image/png', 1, $4, 'the-real-name.png', NOW() + INTERVAL '1 hour')`, id, owner.id, kind, id.String())
		return id
	}
	hers, his, film := picture(ana.person, "image"), picture(bento, "image"), picture(ana.person, "video")
	for name, id := range map[string]any{"of somebody else": his, "a film": film, "none": uuid.New(), "nonsense": "abc"} {
		if a := ana.person.call("PATCH", "/api/creators/me", map[string]any{"avatar_media_id": id}); a.Status != 400 {
			t.Errorf("a picture %s = %d", name, a.Status)
		}
	}
	bento.call("GET", "/api/media/"+hers.String(), nil).is(404)
	var out struct{ Creator struct{ Avatar string } }
	ana.person.call("PATCH", "/api/creators/me", map[string]any{"avatar_media_id": hers}).is(200).into(&out)
	if out.Creator.Avatar != "/api/media/"+hers.String()+"/file" {
		t.Fatalf("the picture is at %q", out.Creator.Avatar)
	}
	if n := w.one(`SELECT COUNT(*) FROM media_objects WHERE id = $1 AND expires_at IS NULL`, hers); n != 1 {
		t.Fatal("the picture of a creator goes with the relay")
	}
	// Anybody sees the picture, and nobody is told which account it came from.
	if err := os.WriteFile(filepath.Join(w.cfg.Media.Dir, hers.String()), anIcon, 0o600); err != nil {
		t.Fatal(err)
	}
	for _, path := range []string{"/api/media/" + hers.String(), out.Creator.Avatar} {
		a := bento.call("GET", path, nil).is(200)
		if said := string(a.Raw) + fmt.Sprint(a.Header); strings.Contains(said, ana.id.String()) || strings.Contains(said, "real-name") {
			t.Errorf("%s says who the creator is: %.400s", path, said)
		}
	}
	if raw := string(ana.person.call("GET", "/api/media/"+hers.String(), nil).is(200).Raw); !strings.Contains(raw, ana.id.String()) || !strings.Contains(raw, "the-real-name.png") {
		t.Errorf("whoever sent it is not told what it is: %s", raw)
	}
	// The picture of the account itself would say it all the same.
	w.exec(`UPDATE users SET avatar_uri = $2 WHERE id = $1`, ana.id, "/api/media/"+hers.String()+"/file")
	ana.person.call("PATCH", "/api/creators/me", map[string]any{"avatar_media_id": hers}).says(400, "invalid_avatar")
	w.exec(`UPDATE users SET avatar_uri = '' WHERE id = $1`, ana.id)
	ana.person.call("PATCH", "/api/creators/me", map[string]any{"avatar_media_id": nil, "name": "Ana K."}).is(200).into(&out)
	if out.Creator.Avatar != "" {
		t.Fatal("the picture stays")
	}
	bento.call("GET", "/api/media/"+hers.String(), nil).is(404)
}

// A creation says which bot it has. The bot does not say whose it is, which would be
// whose the creation is.
func TestABotDoesNotSayWhoseItIs(t *testing.T) {
	w := whole(t)
	ana, bento := w.person("Ana", "ios"), w.person("Bento", "ios")
	name := "conta" + uuid.NewString()[:6] + "_bot"
	var made struct {
		Bot struct{ ID uuid.UUID } `json:"bot"`
	}
	ana.call("POST", "/api/bots", map[string]string{"username": name, "display_name": "Contas"}).is(201).into(&made)
	if made.Bot.ID == uuid.Nil {
		t.Fatal("no bot was made")
	}
	group := w.chat("group", bento, ana)
	w.exec(`UPDATE chat_participants SET role = 'admin' WHERE chat_id = $1`, group)
	in := bento.call("POST", "/api/chats/"+group.String()+"/bots", map[string]any{"bot_id": made.Bot.ID, "scopes": []string{}}).is(201)
	for what, a := range map[string]answer{
		"its page": bento.call("GET", "/api/bots/"+name, nil).is(200), "the bots of a group": bento.call("GET", "/api/chats/"+group.String()+"/bots", nil).is(200), "adding it": in,
	} {
		if strings.Contains(string(a.Raw), ana.id.String()) || strings.Contains(string(a.Raw), uuid.Nil.String()) {
			t.Errorf("%s says whose it is: %s", what, a.Raw)
		}
	}
	if raw := string(ana.call("GET", "/api/bots/"+name, nil).is(200).Raw); !strings.Contains(raw, ana.id.String()) {
		t.Errorf("its owner does not know it for theirs: %s", raw)
	}
}

// A phone that was signed out is out here too, and not only once its token runs out.
func TestAPhoneThatWasSignedOutIsOut(t *testing.T) {
	w := whole(t)
	ana := w.maker("Ana")
	const mine = "/api/creators/creations"
	ana.call("GET", mine, nil).is(200)
	w.exec(`UPDATE sessions SET revoked_at = now() WHERE user_id = $1`, ana.id)
	for _, path := range []string{"/api/users/me", mine, "/api/creators/dev"} {
		if a := ana.call("GET", path, nil); a.Status != 401 {
			t.Errorf("%s = %d", path, a.Status)
		}
	}
	// The computer that she connected is not that phone, and is signed out by itself.
	ana.cli("GET", mine, nil).is(200)
}
