package auth

import (
	"net/http"
)

// Response carries the authenticated Principal.
type Response struct {
	Principal *Principal
}

// Request is the core authenticator interface and returns:
//   - *Response: Authenticated identity.
//   - bool (ok): true if this authenticator handled and authenticated the request.
//     false if this authenticator does not apply to this request (skip to next).
//   - error: non-nil if authentication was attempted but failed catastrophically (e.g. malformed JWT).
type Request interface {
	AuthenticateRequest(req *http.Request) (*Response, bool, error)
}
