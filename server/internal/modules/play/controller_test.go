package play

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

func post(h func(*gin.Context), id, user uuid.UUID, body string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	w := httptest.NewRecorder()
	ctx, _ := gin.CreateTestContext(w)
	ctx.Request = httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body))
	ctx.Params = gin.Params{{Key: "id", Value: id.String()}}
	ctx.Set("auth.user_id", user) // what the Auth middleware leaves
	h(ctx)
	ctx.Writer.WriteHeaderNow()
	return w
}

func TestTheChatDoorOverHTTP(t *testing.T) {
	e := setup(t)
	a, b := e.user(), e.user()
	chat := e.befriend(a, b)
	c := NewController(e.svc)

	var got struct {
		ID     uuid.UUID `json:"id"`
		ChatID uuid.UUID `json:"chat_id"`
		From   bool      `json:"from_chat"`
		Opened *bool     `json:"opened"`
	}
	for i, want := range []bool{true, false} {
		w := post(c.PostChat, chat, a, `{"game":"chess"}`)
		if w.Code != http.StatusOK {
			t.Fatalf("tap %d: %d %s", i, w.Code, w.Body)
		}
		got.Opened = nil
		e.ok(json.Unmarshal(w.Body.Bytes(), &got))
		if got.Opened == nil || *got.Opened != want || got.ChatID != chat || !got.From {
			t.Errorf("tap %d: %s", i, w.Body)
		}
	}

	// Invitations are to people: a whole chat is not one.
	w := post(c.PostInvite, got.ID, a, `{"chat_id":"`+chat.String()+`"}`)
	if w.Code != http.StatusBadRequest {
		t.Errorf("inviting a chat: %d %s", w.Code, w.Body)
	}
	w = post(c.PostInvite, got.ID, a, `{"user_ids":["`+b.String()+`"]}`)
	if w.Code != http.StatusNoContent || !e.w.got(b, "play.invite") {
		t.Errorf("inviting a friend: %d %s", w.Code, w.Body)
	}
}
