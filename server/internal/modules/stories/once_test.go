package stories

import (
	"context"
	"errors"
	"testing"
)

// A phone that never got the answer sends the same story again (#815).
func TestTheSameStoryTwiceIsOne(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(db), nil)
	ana := createUser(t, db, "once")
	send := func(client string) Story {
		t.Helper()
		st, err := svc.Create(ctx, ana, CreateRequest{Kind: KindText, Caption: "hello", ClientID: client})
		if err != nil {
			t.Fatal(err)
		}
		return st
	}
	if _, err := svc.Sent(ctx, ana, "one"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("nothing sent yet: %v", err)
	}
	first := send("one")
	if send("one").ID != first.ID {
		t.Fatal("published twice")
	}
	if send("two").ID == first.ID || send("").ID == send("").ID {
		t.Fatal("another story is taken for the same one")
	}
	ids := make(chan string, 6)
	for range cap(ids) {
		go func() {
			st, err := svc.Create(ctx, ana, CreateRequest{Kind: KindText, Caption: "hello", ClientID: "race"})
			if err != nil {
				t.Error(err)
			}
			ids <- st.ID.String()
		}()
	}
	one := <-ids
	for range cap(ids) - 1 {
		if <-ids != one {
			t.Fatal("published twice at the same time")
		}
	}
	// Its day has passed: it did arrive, and is not published again.
	if _, err := db.Exec(ctx, `UPDATE stories SET expires_at = NOW() - INTERVAL '1 hour' WHERE id = $1`, first.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.Sent(ctx, ana, "one"); !errors.Is(err, ErrOver) {
		t.Fatalf("an old one = %v", err)
	}
}

// Its comments are private from the moment it exists, and not a moment after.
func TestAStoryIsBornWithPrivateComments(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	svc := NewService(NewRepository(db), nil)
	yes := true
	st, err := svc.Create(ctx, createUser(t, db, "private"), CreateRequest{Kind: KindText, Caption: "hello", CommentsPrivate: &yes})
	if err != nil {
		t.Fatal(err)
	}
	var private bool
	if err := db.QueryRow(ctx, `SELECT comments_private FROM stories WHERE id = $1`, st.ID).Scan(&private); err != nil || !private {
		t.Fatalf("private %v, %v", private, err)
	}
}
