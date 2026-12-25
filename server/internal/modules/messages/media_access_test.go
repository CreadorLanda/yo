package messages

import (
	"context"
	"errors"
	"testing"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/media"
	"github.com/google/uuid"
)

type mediaAccessStub struct {
	allowed bool
}

func (s mediaAccessStub) CanRead(context.Context, uuid.UUID, uuid.UUID) (bool, error) {
	return s.allowed, nil
}

// renewingMedia also remembers what was given more time.
type renewingMedia struct {
	mediaAccessStub
	renewed []uuid.UUID
	err     error
}

func (m *renewingMedia) Renew(_ context.Context, ids []uuid.UUID) error {
	m.renewed = append(m.renewed, ids...)
	return m.err
}

func TestSendMessageCreatesMediaGrantOnlyAfterAuthorization(t *testing.T) {
	pool := testDB(t)
	ctx := context.Background()
	alice := createTestUser(t, pool, "media_owner_"+uuid.NewString()[:8])
	bob := createTestUser(t, pool, "media_peer_"+uuid.NewString()[:8])
	svc := newTestService(pool)
	chat, err := svc.CreateDirectChat(ctx, alice, bob)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AcceptChat(ctx, chat.ID, bob); err != nil {
		t.Fatal(err)
	}

	mediaRow, err := media.NewRepository(pool).Insert(ctx, alice, media.KindImage,
		"application/octet-stream", 1, alice.String()+"/"+uuid.NewString(), "", nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	request := SendMessageRequest{
		Content:  testDirectEnvelope("encrypted media message"),
		MediaIDs: []uuid.UUID{mediaRow.ID},
	}
	svc.WithMediaAccess(mediaAccessStub{allowed: false})
	if _, err := svc.SendMessage(ctx, chat.ID, alice, request); !errors.Is(err, ErrInvalidMediaReference) {
		t.Fatalf("unauthorized media reference error = %v, want ErrInvalidMediaReference", err)
	}
	var count int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM chat_media_access WHERE media_id = $1`, mediaRow.ID).Scan(&count); err != nil {
		t.Fatal(err)
	}
	if count != 0 {
		t.Fatalf("unauthorized media created %d grants", count)
	}

	svc.WithMediaAccess(mediaAccessStub{allowed: true})
	msg, err := svc.SendMessage(ctx, chat.ID, alice, request)
	if err != nil {
		t.Fatalf("authorized SendMessage: %v", err)
	}
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM chat_media_access WHERE message_id = $1 AND media_id = $2`, msg.ID, mediaRow.ID).Scan(&count); err != nil {
		t.Fatal(err)
	}
	if count != 1 {
		t.Fatalf("message has %d media grants, want 1", count)
	}

	// A forwarded file may be near its end where it came from. It is linked to
	// a new message now, and failing to renew it does not lose the message.
	for _, fails := range []error{nil, errors.New("down")} {
		renewing := &renewingMedia{mediaAccessStub: mediaAccessStub{allowed: true}, err: fails}
		svc.WithMediaAccess(renewing)
		if _, err := svc.SendMessage(ctx, chat.ID, alice, request); err != nil {
			t.Fatalf("SendMessage with renewal %v: %v", fails, err)
		}
		if len(renewing.renewed) != 1 || renewing.renewed[0] != mediaRow.ID {
			t.Fatalf("renewed %v, want the file of the message", renewing.renewed)
		}
	}
	refused := &renewingMedia{}
	svc.WithMediaAccess(refused)
	if _, err := svc.SendMessage(ctx, chat.ID, alice, request); !errors.Is(err, ErrInvalidMediaReference) || len(refused.renewed) != 0 {
		t.Fatalf("a refused file was renewed: %v, %v", refused.renewed, err)
	}
}
