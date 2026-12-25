package admin

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// fakeStore keeps people, channels and bots in maps, with a role and a
// badge each, and records what was applied.
type fakeStore struct {
	roles    map[uuid.UUID]Role
	targets  map[uuid.UUID]Verification
	applied  []AuditRecord
	lastList ListQuery

	requests  map[uuid.UUID]RequestTarget
	decisions []Decision
}

func newFake() *fakeStore {
	return &fakeStore{roles: map[uuid.UUID]Role{}, targets: map[uuid.UUID]Verification{}}
}

func (f *fakeStore) Member(_ context.Context, id uuid.UUID) (Me, error) {
	r, ok := f.roles[id]
	if !ok || r == RoleNone {
		return Me{}, ErrNotStaff
	}
	return Me{ID: id, Username: "u" + id.String()[:4], Role: r}, nil
}
func (f *fakeStore) Stats(context.Context, time.Time) (Stats, error) { return Stats{}, nil }
func (f *fakeStore) ListUsers(_ context.Context, q ListQuery) (Page[UserRow], error) {
	f.lastList = q
	return Page[UserRow]{Items: []UserRow{}}, nil
}
func (f *fakeStore) ListChannels(context.Context, ListQuery) (Page[ChannelRow], error) {
	return Page[ChannelRow]{}, nil
}
func (f *fakeStore) ListBots(context.Context, ListQuery) (Page[BotRow], error) {
	return Page[BotRow]{}, nil
}
func (f *fakeStore) ListAudit(context.Context, int, int) (Page[AuditEntry], error) {
	return Page[AuditEntry]{}, nil
}
func (f *fakeStore) Target(_ context.Context, _ TargetType, id uuid.UUID) (string, Verification, error) {
	v, ok := f.targets[id]
	if !ok {
		return "", "", ErrNotFound
	}
	return "@target", v, nil
}
func (f *fakeStore) UserRole(_ context.Context, id uuid.UUID) (string, Role, error) {
	if _, ok := f.targets[id]; !ok {
		if _, ok := f.roles[id]; !ok {
			return "", RoleNone, ErrNotFound
		}
	}
	return "person", f.roles[id], nil
}
func (f *fakeStore) ApplyVerification(_ context.Context, _ TargetType, id uuid.UUID, v Verification, rec AuditRecord) error {
	f.targets[id] = v
	f.applied = append(f.applied, rec)
	return nil
}
func (f *fakeStore) ListBotRequests(context.Context, string, int, int) (Page[BotRequest], error) {
	return Page[BotRequest]{}, nil
}
func (f *fakeStore) BotRequestTarget(_ context.Context, id uuid.UUID) (RequestTarget, error) {
	t, ok := f.requests[id]
	if !ok {
		return RequestTarget{}, ErrNotFound
	}
	return t, nil
}
func (f *fakeStore) ApplyBotDecision(_ context.Context, _ uuid.UUID, d Decision, rec AuditRecord) error {
	f.decisions = append(f.decisions, d)
	f.applied = append(f.applied, rec)
	return nil
}
func (f *fakeStore) ApplyStaffRole(_ context.Context, id uuid.UUID, r Role, rec AuditRecord) error {
	owners := 0
	for _, role := range f.roles {
		if role == RoleOwner {
			owners++
		}
	}
	if f.roles[id] == RoleOwner && r != RoleOwner && owners == 1 {
		return ErrLastOwner
	}
	f.roles[id] = r
	f.applied = append(f.applied, rec)
	return nil
}

func TestRoleAtLeast(t *testing.T) {
	cases := []struct {
		r, min Role
		want   bool
	}{
		{RoleOwner, RoleAdmin, true},
		{RoleAdmin, RoleAdmin, true},
		{RoleModerator, RoleAdmin, false},
		{RoleNone, RoleModerator, false},
		{RoleNone, RoleNone, false},
		{Role("root"), RoleModerator, false},
	}
	for _, c := range cases {
		if got := c.r.AtLeast(c.min); got != c.want {
			t.Errorf("%q.AtLeast(%q) = %v, want %v", c.r, c.min, got, c.want)
		}
	}
}

func TestSetVerificationRoles(t *testing.T) {
	ctx := context.Background()
	target := uuid.New()
	cases := []struct {
		name    string
		role    Role
		current Verification
		to      Verification
		want    error
	}{
		{"moderator only reads", RoleModerator, VerificationNone, VerificationVerified, ErrForbidden},
		{"admin verifies", RoleAdmin, VerificationNone, VerificationBrand, nil},
		{"admin removes a badge", RoleAdmin, VerificationInstitution, VerificationNone, nil},
		{"admin cannot grant official", RoleAdmin, VerificationNone, VerificationOfficial, ErrForbidden},
		{"admin cannot take official away", RoleAdmin, VerificationOfficial, VerificationNone, ErrForbidden},
		{"owner grants official", RoleOwner, VerificationNone, VerificationOfficial, nil},
		{"unknown badge", RoleOwner, VerificationNone, Verification("gold"), ErrInvalidVerification},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			f := newFake()
			f.targets[target] = c.current
			s := NewService(f)
			actor := Me{ID: uuid.New(), Username: "staff", Role: c.role}
			err := s.SetVerification(ctx, actor, TargetChannel, target, SetVerificationRequest{Verification: c.to, Note: "ok"})
			if !errors.Is(err, c.want) {
				t.Fatalf("err = %v, want %v", err, c.want)
			}
			if c.want != nil {
				if len(f.applied) != 0 {
					t.Fatal("a refused change was applied")
				}
				return
			}
			if f.targets[target] != c.to {
				t.Fatalf("verification = %q, want %q", f.targets[target], c.to)
			}
			rec := f.applied[0]
			if rec.Action != ActionSetVerification || rec.ActorUsername != "staff" ||
				rec.Detail["from"] != string(c.current) || rec.Detail["to"] != string(c.to) || rec.Detail["note"] != "ok" {
				t.Fatalf("audit = %+v", rec)
			}
		})
	}
}

func TestSetVerificationUnknownTarget(t *testing.T) {
	s := NewService(newFake())
	err := s.SetVerification(context.Background(), Me{ID: uuid.New(), Role: RoleOwner}, TargetUser, uuid.New(),
		SetVerificationRequest{Verification: VerificationVerified})
	if !errors.Is(err, ErrNotFound) {
		t.Fatalf("err = %v, want ErrNotFound", err)
	}
}

func TestSetStaffRole(t *testing.T) {
	ctx := context.Background()
	owner, other, person := uuid.New(), uuid.New(), uuid.New()
	f := newFake()
	f.roles[owner] = RoleOwner
	f.roles[other] = RoleAdmin
	f.targets[person] = VerificationNone
	s := NewService(f)
	me := Me{ID: owner, Username: "boss", Role: RoleOwner}

	if err := s.SetStaffRole(ctx, Me{ID: other, Role: RoleAdmin}, person, RoleModerator); !errors.Is(err, ErrForbidden) {
		t.Fatalf("admin naming the team: err = %v, want ErrForbidden", err)
	}
	if err := s.SetStaffRole(ctx, me, owner, RoleAdmin); !errors.Is(err, ErrOwnRole) {
		t.Fatalf("own role: err = %v, want ErrOwnRole", err)
	}
	if err := s.SetStaffRole(ctx, me, person, Role("root")); !errors.Is(err, ErrInvalidRole) {
		t.Fatalf("bad role: err = %v, want ErrInvalidRole", err)
	}
	if err := s.SetStaffRole(ctx, me, person, RoleModerator); err != nil {
		t.Fatalf("add moderator: %v", err)
	}
	if f.roles[person] != RoleModerator {
		t.Fatalf("role = %q", f.roles[person])
	}
	if err := s.SetStaffRole(ctx, me, other, RoleNone); err != nil {
		t.Fatalf("remove admin: %v", err)
	}
	if rec := f.applied[len(f.applied)-1]; rec.TargetLabel != "@person" || rec.Detail["from"] != "admin" || rec.Detail["to"] != "" {
		t.Fatalf("audit = %+v", rec)
	}
	// The last owner cannot be taken off by another owner either.
	second := Me{ID: other, Username: "second", Role: RoleOwner}
	f.roles[other] = RoleOwner
	if err := s.SetStaffRole(ctx, second, owner, RoleAdmin); err != nil {
		t.Fatalf("with two owners one may step down: %v", err)
	}
	if err := s.SetStaffRole(ctx, me, other, RoleNone); !errors.Is(err, ErrLastOwner) {
		t.Fatalf("last owner: err = %v, want ErrLastOwner", err)
	}
}

func TestListLimits(t *testing.T) {
	f := newFake()
	s := NewService(f)
	if _, err := s.Users(context.Background(), ListQuery{Limit: 1000, Offset: -5}); err != nil {
		t.Fatal(err)
	}
	if f.lastList.Limit != maxLimit || f.lastList.Offset != 0 {
		t.Fatalf("query = %+v", f.lastList)
	}
	if _, err := s.Users(context.Background(), ListQuery{}); err != nil {
		t.Fatal(err)
	}
	if f.lastList.Limit != defaultLimit {
		t.Fatalf("default limit = %d", f.lastList.Limit)
	}
	if _, err := s.Users(context.Background(), ListQuery{Verification: "gold"}); !errors.Is(err, ErrInvalidVerification) {
		t.Fatalf("err = %v, want ErrInvalidVerification", err)
	}
}

func TestLikePatternEscapes(t *testing.T) {
	if got := likePattern(` 50%_a\b `); got != `%50\%\_a\\b%` {
		t.Fatalf("likePattern = %q", got)
	}
}

// Someone off the team gets a 404 from every admin route, as if it were not
// there; a team member reaches it.
func TestRequireStaff(t *testing.T) {
	gin.SetMode(gin.TestMode)
	staff, outsider := uuid.New(), uuid.New()
	f := newFake()
	f.roles[staff] = RoleModerator
	ctl := NewController(NewService(f))
	for _, c := range []struct {
		id   uuid.UUID
		want int
	}{{outsider, http.StatusNotFound}, {staff, http.StatusOK}} {
		r := gin.New()
		r.Use(func(ctx *gin.Context) { ctx.Set("auth.user_id", c.id); ctx.Next() })
		Register(r.Group("/api"), ctl)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/admin/me", nil))
		if w.Code != c.want {
			t.Fatalf("status = %d, want %d", w.Code, c.want)
		}
	}
}
