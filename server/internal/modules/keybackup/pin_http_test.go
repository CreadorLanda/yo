package keybackup

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type stubPIN struct {
	need  bool
	valid string
}

func (s stubPIN) RequireWhenSet(_ context.Context, _ uuid.UUID, pin string) error {
	if !s.need {
		return nil
	}
	if pin == "" || pin != s.valid {
		return ErrInvalidPin
	}
	return nil
}

func TestDestroyingBackupRequiresAccountPIN(t *testing.T) {
	gin.SetMode(gin.TestMode)
	h := newHarness(t)
	user := h.user
	ctl := NewController(h.svc).WithAccountPIN(stubPIN{need: true, valid: "123456"})
	r := gin.New()
	r.Use(func(c *gin.Context) {
		c.Set("auth.user_id", user)
		c.Next()
	})
	Register(r.Group("/"), ctl, func(c *gin.Context) { c.Next() })

	del := httptest.NewRequest(http.MethodDelete, "/keybackup", nil)
	delRec := httptest.NewRecorder()
	r.ServeHTTP(delRec, del)
	if delRec.Code != http.StatusUnauthorized {
		t.Fatalf("DELETE without PIN = %d %s, want 401", delRec.Code, delRec.Body.String())
	}
	if _, err := h.store.Get(context.Background(), user); err != nil {
		t.Fatalf("backup disappeared after refused DELETE: %v", err)
	}

	body, _ := json.Marshal(SetupRequest{
		Salt: encode(bytes.Repeat([]byte{7}, 16)), KDF: "scrypt:14:8:1", AuthKey: key(3), WriteToken: key(4),
	})
	overwrite := httptest.NewRequest(http.MethodPost, "/keybackup", bytes.NewReader(body))
	overwrite.Header.Set("Content-Type", "application/json")
	overRec := httptest.NewRecorder()
	r.ServeHTTP(overRec, overwrite)
	if overRec.Code != http.StatusUnauthorized {
		t.Fatalf("POST overwrite without PIN = %d %s, want 401", overRec.Code, overRec.Body.String())
	}
	row, err := h.store.Get(context.Background(), user)
	if err != nil || string(row.Blob) != "sealed" {
		t.Fatalf("overwrite without PIN changed the blob: %v %#v", err, row.Blob)
	}

	okDel := httptest.NewRequest(http.MethodDelete, "/keybackup", nil)
	okDel.Header.Set("X-Account-Pin", "123456")
	okRec := httptest.NewRecorder()
	r.ServeHTTP(okRec, okDel)
	if okRec.Code != http.StatusNoContent {
		t.Fatalf("DELETE with PIN = %d %s", okRec.Code, okRec.Body.String())
	}
}

func TestFirstBackupSetupDoesNotRequirePIN(t *testing.T) {
	gin.SetMode(gin.TestMode)
	store := newMem()
	svc := NewService(store, secret)
	user := uuid.New()
	ctl := NewController(svc).WithAccountPIN(stubPIN{need: true, valid: "123456"})
	r := gin.New()
	r.Use(func(c *gin.Context) {
		c.Set("auth.user_id", user)
		c.Next()
	})
	Register(r.Group("/"), ctl, func(c *gin.Context) { c.Next() })

	body, _ := json.Marshal(SetupRequest{
		Salt: encode(bytes.Repeat([]byte{7}, 16)), KDF: "scrypt:14:8:1", AuthKey: key(1), WriteToken: key(2),
	})
	req := httptest.NewRequest(http.MethodPost, "/keybackup", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("first setup without PIN = %d %s, want 200", rec.Code, rec.Body.String())
	}
}
