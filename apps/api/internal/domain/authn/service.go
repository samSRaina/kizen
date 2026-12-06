package authn

import (
	"context"
)

// SessionVerifier resolves a session token to a principal.
type SessionVerifier interface {
	// VerifySession returns a principal for a valid session.
	// A missing, invalid, or expired token returns (nil, nil).
	// An error means verification could not be completed.
	VerifySession(ctx context.Context, sessionToken string) (*Principal, error)
}
