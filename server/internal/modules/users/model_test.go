package users

import (
	"testing"

	"github.com/gin-gonic/gin/binding"
	"github.com/google/uuid"
)

func TestPatchRequestAcceptsUploadedAvatarPath(t *testing.T) {
	path := "/api/media/" + uuid.NewString() + "/file"
	req := PatchRequest{AvatarURI: &path}

	if err := binding.Validator.ValidateStruct(req); err != nil {
		t.Fatalf("uploaded avatar path rejected by request binding: %v", err)
	}
}
