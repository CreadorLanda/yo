package rooms

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestErrorsMapToStatuses(t *testing.T) {
	gin.SetMode(gin.TestMode)
	cases := []struct {
		err  error
		code int
		body string
	}{
		{ErrDisabled, http.StatusServiceUnavailable, ErrDisabled.Error()},
		// Not allowed reads exactly like no room, so it confirms nothing.
		{ErrNotAllowed, http.StatusNotFound, ErrNoRoom.Error()},
		{ErrNoRoom, http.StatusNotFound, ErrNoRoom.Error()},
		{ErrLocked, http.StatusConflict, ErrLocked.Error()},
		{ErrFull, http.StatusConflict, ErrFull.Error()},
		{ErrKicked, http.StatusForbidden, ErrKicked.Error()},
		{ErrForbidden, http.StatusForbidden, ErrForbidden.Error()},
		{ErrNotInRoom, http.StatusConflict, ErrNotInRoom.Error()},
		{fmt.Errorf("wrapped: %w", ErrLocked), http.StatusConflict, ErrLocked.Error()},
		{fmt.Errorf("db down"), http.StatusInternalServerError, "internal"},
	}
	for _, c := range cases {
		w := httptest.NewRecorder()
		ctx, _ := gin.CreateTestContext(w)
		writeError(ctx, c.err)
		want := fmt.Sprintf(`{"error":%q}`, c.body)
		if w.Code != c.code || w.Body.String() != want {
			t.Errorf("%v: got %d %s, want %d %s", c.err, w.Code, w.Body.String(), c.code, want)
		}
	}
}
