package middleware

import (
	"errors"
	"net/http"

	"github.com/samsraina/kizen/internal/domain/authn"
)

type CookieSession struct {
	cookieName string
	verifier   authn.SessionVerifier
}

func NewCookieSession(cookieName string, verifier authn.SessionVerifier) *CookieSession {
	return &CookieSession{
		cookieName: cookieName,
		verifier:   verifier,
	}
}

func (s *CookieSession) Authenticate(r *http.Request) (*authn.Principal, error) {
	cookie, err := r.Cookie(s.cookieName)
	if errors.Is(err, http.ErrNoCookie) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	return s.verifier.VerifySession(r.Context(), cookie.Value)
}
