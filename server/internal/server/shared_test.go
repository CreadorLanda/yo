package server

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
)

func sealedDirect(size int) string {
	header := base64.RawURLEncoding.EncodeToString([]byte(`{"v":2,"ik":"key","n":1}`))
	return "soc1." + header + "." + base64.RawURLEncoding.EncodeToString(make([]byte, size))
}

type sharedPart struct {
	Entries []struct {
		Seq       int64     `json:"seq"`
		SenderID  uuid.UUID `json:"sender_id"`
		Body      string    `json:"body"`
		CreatedAt time.Time `json:"created_at"`
	} `json:"entries"`
	First int64 `json:"first"`
}

func TestSharedEntriesOfAChat(t *testing.T) {
	w := whole(t)
	ana, bento, zuri := w.person("Ana", "android"), w.person("Bento", "ios"), w.person("Zuri", "web")
	group := w.chat("group", ana, bento)
	at := "/api/chats/" + group.String() + "/shared"

	var empty sharedPart
	ana.call("GET", at, nil).is(200).into(&empty)
	if empty.Entries == nil || len(empty.Entries) != 0 || empty.First != 0 {
		t.Fatalf("an empty chat = %+v", empty)
	}

	// The other phones of the sender hear it too, and nobody outside the chat does.
	tablet := ana.on("android").listen()
	bentos, zuris := bento.listen(), zuri.listen()
	var one struct {
		Seq       int64     `json:"seq"`
		CreatedAt time.Time `json:"created_at"`
	}
	body := groupEnvelope(ana.id)
	ana.call("POST", at, map[string]string{"body": body}).is(201).into(&one)
	if one.Seq != 1 || time.Since(one.CreatedAt) > time.Minute {
		t.Fatalf("the first entry = %+v", one)
	}
	for who, e := range map[string]ear{"her tablet": tablet, "bento": bentos} {
		f := e.hears("chat.shared")
		var p map[string]any
		_ = json.Unmarshal(f.Payload, &p)
		if f.ChatID != group.String() || p["seq"] != 1.0 || p["body"] != body || p["sender_id"] != ana.id.String() || p["created_at"] == nil || len(p) != 4 {
			t.Fatalf("%s heard %s %s", who, f.ChatID, f.Payload)
		}
	}
	zuris.hearsNo("chat.shared")

	// It leaves nothing behind that a message would.
	if n := w.one(`SELECT COUNT(*) FROM messages WHERE chat_id = $1`, group); n != 0 {
		t.Fatalf("%d messages came of it", n)
	}
	if n := w.one(`SELECT COUNT(*) FROM activity_items WHERE user_id = $1`, bento.id); n != 0 {
		t.Fatalf("%d notices came of it", n)
	}

	// The numbers are of the chat: another one begins at 1.
	other := w.chat("direct", ana, zuri)
	zuri.call("POST", "/api/chats/"+other.String()+"/shared", map[string]string{"body": sealedDirect(60)}).is(201).into(&one)
	if one.Seq != 1 {
		t.Fatalf("another chat begins at %d", one.Seq)
	}

	for range 4 {
		bento.call("POST", at, map[string]string{"body": groupEnvelope(bento.id)}).is(201)
	}
	var part sharedPart
	ana.call("GET", at+"?after=1&limit=2", nil).is(200).into(&part)
	if len(part.Entries) != 2 || part.Entries[0].Seq != 2 || part.Entries[1].Seq != 3 || part.Entries[0].SenderID != bento.id || part.First != 1 {
		t.Fatalf("after the first = %+v", part)
	}
	ana.call("GET", at+"?after=5", nil).is(200).into(&part)
	if len(part.Entries) != 0 || part.First != 1 {
		t.Fatalf("after the last = %+v", part)
	}
}

func TestOnlyWhoMayWriteShares(t *testing.T) {
	w := whole(t)
	ana, bento, zuri := w.person("Ana", "android"), w.person("Bento", "ios"), w.person("Zuri", "web")
	group, direct := w.chat("group", ana, bento), w.chat("direct", ana, bento)
	at := func(id uuid.UUID) string { return "/api/chats/" + id.String() + "/shared" }
	say := func(body string) map[string]string { return map[string]string{"body": body} }

	// Not in the chat, or no such chat: the same answer.
	zuri.call("GET", at(group), nil).says(404, "not_found")
	zuri.call("POST", at(group), say(groupEnvelope(zuri.id))).says(404, "not_found")
	zuri.call("GET", at(uuid.New()), nil).says(404, "not_found")
	zuri.call("GET", "/api/chats/nonsense/shared", nil).says(404, "not_found")
	w.call("", "GET", at(group), nil).is(401)

	// Only what is sealed, for that chat and by whoever sends it.
	for name, body := range map[string]string{
		"words": "olá", "nothing": "", "half": "soc1g.abc", "of a direct chat": sealedDirect(60), "of somebody else": groupEnvelope(ana.id), "too short": "soc1g." + strings.Repeat("a", 20),
	} {
		if a := bento.call("POST", at(group), say(body)); a.Status != 400 {
			t.Errorf("%s = %d %s", name, a.Status, a.Raw)
		} else {
			a.says(400, "not_sealed")
		}
	}
	bento.call("POST", at(direct), say(groupEnvelope(bento.id))).says(400, "not_sealed")
	bento.call("POST", at(direct), say(sealedDirect(20))).says(400, "not_sealed")

	bento.call("POST", at(direct), say(sealedDirect(48000))).is(201)
	bento.call("POST", at(direct), say(sealedDirect(49200))).says(413, "too_big")
	bento.call("POST", at(direct), say(sealedDirect(300<<10))).says(413, "too_big")

	// Whoever may not send a message does not share either.
	w.exec(`UPDATE chats SET who_can_message = 'admins' WHERE id = $1`, group)
	bento.call("POST", at(group), say(groupEnvelope(bento.id))).says(403, "cannot_write")
	ana.call("POST", at(group), say(groupEnvelope(ana.id))).is(201)
	bento.call("GET", at(group), nil).is(200)

	w.exec(`INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)`, ana.id, bento.id)
	bento.call("POST", at(direct), say(sealedDirect(60))).says(403, "cannot_write")
	ana.call("POST", at(direct), say(sealedDirect(60))).says(403, "cannot_write")
	w.exec(`DELETE FROM blocks WHERE blocker_id = $1`, ana.id)
	ana.call("POST", at(direct), say(sealedDirect(60))).is(201)

	low, high := ana.id, bento.id
	if low.String() > high.String() {
		low, high = high, low
	}
	w.exec(`INSERT INTO contact_cooldowns (user_low, user_high, until) VALUES ($1, $2, NOW() + INTERVAL '1 day')`, low, high)
	ana.call("POST", at(direct), say(sealedDirect(60))).says(403, "cannot_write")

	// A chat that nobody accepted yet takes one message, and none of these.
	asked := w.chat("direct", zuri, ana)
	w.exec(`UPDATE chats SET status = 'pending' WHERE id = $1`, asked)
	zuri.call("POST", at(asked), say(sealedDirect(60))).says(403, "cannot_write")
}

func TestSharedNumbersHaveNoGapsWhenManyWriteAtOnce(t *testing.T) {
	w := whole(t)
	people := []person{w.person("Ana", "android"), w.person("Bento", "ios"), w.person("Kieza", "web")}
	group := w.chat("group", people...)
	at := "/api/chats/" + group.String() + "/shared"
	const each = 20
	var wg sync.WaitGroup
	seen := make(chan int64, len(people)*each)
	for _, p := range people {
		for range each {
			wg.Add(1)
			go func() {
				defer wg.Done()
				var one struct {
					Seq int64 `json:"seq"`
				}
				a := p.call("POST", at, map[string]string{"body": groupEnvelope(p.id)})
				if a.Status == http.StatusCreated {
					a.into(&one)
				}
				seen <- one.Seq
			}()
		}
	}
	wg.Wait()
	close(seen)
	got := map[int64]bool{}
	for s := range seen {
		got[s] = true
	}
	for i := int64(1); i <= int64(len(people)*each); i++ {
		if !got[i] {
			t.Fatalf("number %d was given to nobody, or twice to somebody", i)
		}
	}
}

func TestSharedEntriesAreFewAndRecent(t *testing.T) {
	w := whole(t)
	ana, bento := w.person("Ana", "android"), w.person("Bento", "ios")
	group := w.chat("group", ana, bento)
	at := "/api/chats/" + group.String() + "/shared"
	fill := func(from, to int, body string) {
		w.exec(`INSERT INTO chat_shared (chat_id, seq, sender_id, body, created_at) SELECT $1, n, $2, $3, NOW() - INTERVAL '1 hour' FROM generate_series($4::int, $5::int) AS n`, group, ana.id, body, from, to)
		w.exec(`INSERT INTO chat_shared_last (chat_id, seq) VALUES ($1, $2) ON CONFLICT (chat_id) DO UPDATE SET seq = EXCLUDED.seq`, group, to)
	}
	fill(1, 2015, "x")
	var part sharedPart
	ana.call("POST", at, map[string]string{"body": groupEnvelope(ana.id)}).is(201) // 2016, a multiple of sixteen
	bento.call("GET", at+"?after=0&limit=500", nil).is(200).into(&part)
	if part.First != 17 || len(part.Entries) != 200 || part.Entries[0].Seq != 17 {
		t.Fatalf("of 2016 entries there are from %d on, %d in a page from %d", part.First, len(part.Entries), part.Entries[0].Seq)
	}
	// Big ones are fewer.
	fill(2017, 2111, strings.Repeat("y", 60<<10))
	ana.call("POST", at, map[string]string{"body": groupEnvelope(ana.id)}).is(201)
	if n := w.one(`SELECT SUM(OCTET_LENGTH(body)) FROM chat_shared WHERE chat_id = $1`, group); n > 4<<20 {
		t.Fatalf("a chat keeps %d bytes", n)
	}

	// Somebody who came to a group that does not show them the past does not see it here either.
	w.exec(`UPDATE chat_participants SET history_from = NOW() - INTERVAL '1 minute' WHERE chat_id = $1 AND user_id = $2`, group, bento.id)
	bento.call("GET", at+"?after=0", nil).is(200).into(&part)
	if part.First != 2112 || len(part.Entries) != 1 {
		t.Fatalf("a newcomer sees from %d on, %d entries", part.First, len(part.Entries))
	}

	// They go with whoever wrote them, and with the chat.
	w.exec(`DELETE FROM chats WHERE id = $1`, group)
	if n := w.one(`SELECT COUNT(*) FROM chat_shared WHERE chat_id = $1`, group); n != 0 {
		t.Fatalf("%d entries of a chat that is gone", n)
	}
}

func TestSharingIsHeldToALimit(t *testing.T) {
	w := whole(t)
	ana, bento := w.person("Ana", "android"), w.person("Bento", "ios")
	group, other := w.chat("group", ana, bento), w.chat("group", ana, bento)
	at := "/api/chats/" + group.String() + "/shared"
	// A minute can turn while this runs, and then the count begins again.
	last := 0
	for i := 1; i <= 170 && last != http.StatusTooManyRequests; i++ {
		a := ana.call("POST", at, map[string]string{"body": groupEnvelope(ana.id)})
		if last = a.Status; last != http.StatusCreated && (last != http.StatusTooManyRequests || i <= 160) {
			t.Fatalf("entry %d = %d %s", i, last, a.Raw)
		}
	}
	if last != http.StatusTooManyRequests {
		t.Fatal("170 entries in a row went through")
	}
	ana.call("POST", at, map[string]string{"body": groupEnvelope(ana.id)}).says(429, "rate_limited")
	// It is of one person in one chat.
	bento.call("POST", at, map[string]string{"body": groupEnvelope(bento.id)}).is(201)
	ana.call("POST", fmt.Sprintf("/api/chats/%s/shared", other), map[string]string{"body": groupEnvelope(ana.id)}).is(201)
}

// A phone knows by the first number whether it misses something, also when there is
// nothing for it to read.
func TestTheFirstOfWhatIsShared(t *testing.T) {
	w := whole(t)
	ana, bento := w.person("Ana", "android"), w.person("Bento", "ios")
	group := w.chat("group", ana, bento)
	at := "/api/chats/" + group.String() + "/shared"
	first := func(p person) int64 {
		t.Helper()
		var part sharedPart
		p.call("GET", at+"?after=0", nil).is(200).into(&part)
		if len(part.Entries) > 0 && part.Entries[0].Seq != part.First {
			t.Fatalf("it begins at %d, and says %d", part.Entries[0].Seq, part.First)
		}
		return part.First
	}
	if n := first(bento); n != 0 {
		t.Fatalf("where nothing was ever shared it is %d", n)
	}
	for range 3 {
		ana.call("POST", at, map[string]string{"body": groupEnvelope(ana.id)}).is(201)
	}
	// Somebody who came after them, to a group that does not show what was before.
	w.exec(`UPDATE chat_shared SET created_at = created_at - INTERVAL '1 hour' WHERE chat_id = $1`, group)
	w.exec(`UPDATE chat_participants SET history_from = NOW() - INTERVAL '1 minute' WHERE chat_id = $1 AND user_id = $2`, group, bento.id)
	if a, b := first(ana), first(bento); a != 1 || b != 4 {
		t.Fatalf("whoever was there has from %d on, and whoever came later from %d", a, b)
	}
	ana.call("POST", at, map[string]string{"body": groupEnvelope(ana.id)}).is(201)
	if n := first(bento); n != 4 {
		t.Fatalf("after one more it is %d", n)
	}
	// All of it is too old to be kept.
	w.exec(`DELETE FROM chat_shared WHERE chat_id = $1`, group)
	if a, b := first(ana), first(bento); a != 5 || b != 5 {
		t.Fatalf("when all of it was dropped it is %d and %d", a, b)
	}
}
