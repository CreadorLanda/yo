package media

import (
	"context"
	"strings"
)

type inviteCtxKey struct{}

// inviteCodeMax is longer than a real invite (16 URL-safe characters) and
// short enough that a caller cannot stuff the query with a payload.
const inviteCodeMax = 64

// ContextWithInvite attaches a group invite code to a media read. The
// controller copies it from ?invite= or X-Group-Invite; CanRead then treats
// a matching live invite as proof the caller may see that group's photo.
func ContextWithInvite(ctx context.Context, code string) context.Context {
	code = strings.TrimSpace(code)
	if code == "" || len(code) > inviteCodeMax {
		return ctx
	}
	return context.WithValue(ctx, inviteCtxKey{}, code)
}

func inviteFrom(ctx context.Context) string {
	code, _ := ctx.Value(inviteCtxKey{}).(string)
	return code
}

// InviteFromRequest is the code a media GET may carry. Query wins over the
// header so a copied invite URL keeps working.
func InviteFromRequest(query, header string) string {
	if code := strings.TrimSpace(query); code != "" {
		return code
	}
	return strings.TrimSpace(header)
}
