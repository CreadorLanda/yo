package keys

import "github.com/gin-gonic/gin"

// An identity key is an X25519 public key, or that key followed by the
// Ed25519 one that signs the device's pre-keys (#760).
const (
	x25519Bytes          = 32
	signedIdentityBytes  = 64
	signedIdentityParam  = "identity"
	signedIdentityWanted = "signed"
)

// identityFor is the identity in the form the caller knows. A client from
// before the signing key takes the field for an X25519 key: given the whole
// thing it cannot seal anything, and drops the sessions it has because the
// identity "changed". Those get the half they understand; ?identity=signed
// asks for all of it.
func identityFor(ctx *gin.Context, identityKey string) string {
	if ctx.Query(signedIdentityParam) == signedIdentityWanted {
		return identityKey
	}
	raw, err := decode(identityKey)
	if err != nil || len(raw) != signedIdentityBytes {
		return identityKey
	}
	return encode(raw[:x25519Bytes])
}
