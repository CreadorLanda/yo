package keys

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestOnlyAClientThatAsksGetsTheSigningHalf(t *testing.T) {
	dh, sign := bytes.Repeat([]byte{1}, 32), bytes.Repeat([]byte{2}, 32)
	whole, half := encode(append(append([]byte{}, dh...), sign...)), encode(dh)

	for _, tt := range []struct{ name, url, stored, want string }{
		{"an older app", "/x", whole, half},
		{"an app that verifies", "/x?identity=signed", whole, whole},
		{"a peer on an older app", "/x?identity=signed", half, half},
		{"both on older apps", "/x", half, half},
	} {
		t.Run(tt.name, func(t *testing.T) {
			ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
			ctx.Request = httptest.NewRequest(http.MethodGet, tt.url, nil)
			if got := identityFor(ctx, tt.stored); got != tt.want {
				t.Fatalf("identityFor = %q, want %q", got, tt.want)
			}
		})
	}
}
