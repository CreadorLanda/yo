package messages

import (
	"context"
	"fmt"
	"testing"

	"github.com/google/uuid"
)

// A client that was offline walks forward from the highest id it has. The
// page must be the OLDEST messages past the cursor, or a gap opens right
// after it whenever more than a page was missed.
func TestListMessagesAfterPagesForwardWithoutGaps(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	svc := newTestService(pool)

	alice := createTestUser(t, pool, "alice_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "bob_"+uuid.NewString()[:8])
	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatal(err)
	}
	var ids []int64
	for i := 0; i < 7; i++ {
		m, err := svc.SendMessage(ctx, chat.ID, alice, SendMessageRequest{Content: testDirectEnvelope(fmt.Sprintf("m%d", i))})
		if err != nil {
			t.Fatal(err)
		}
		ids = append(ids, m.ID)
	}

	// Seen up to the second message; the page size is 3.
	cursor := ids[1]
	var got []int64
	for round := 0; round < 5; round++ {
		page, err := svc.ListMessagesAfter(ctx, chat.ID, bob, 3, cursor)
		if err != nil {
			t.Fatal(err)
		}
		if len(page) == 0 {
			break
		}
		// Newest first, like every other page.
		for i := 1; i < len(page); i++ {
			if page[i-1].ID < page[i].ID {
				t.Fatalf("page not newest-first: %d then %d", page[i-1].ID, page[i].ID)
			}
		}
		for i := len(page) - 1; i >= 0; i-- {
			got = append(got, page[i].ID)
		}
		cursor = page[0].ID
	}
	want := ids[2:]
	if len(got) != len(want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("got %v, want %v", got, want)
		}
	}

	if page, err := svc.ListMessagesAfter(ctx, chat.ID, bob, 3, ids[len(ids)-1]); err != nil || len(page) != 0 {
		t.Fatalf("nothing newer: %v %v", page, err)
	}
	if _, err := svc.ListMessagesAfter(ctx, chat.ID, createTestUser(t, pool, "eve_"+uuid.NewString()[:8]), 3, 1); err == nil {
		t.Fatal("a stranger must not read the chat")
	}
}
