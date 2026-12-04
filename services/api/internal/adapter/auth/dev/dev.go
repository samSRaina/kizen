package dev

import (
	"net/http"
	"strings"

	"github.com/samSRaina/kizen/api/internal/domain/auth"
)

var _ auth.Request = (*Authenticator)(nil)

// Authenticator provides a static development/local authenticator.
type Authenticator struct {
	defaultUserID auth.UserID
	devTokens     map[string]bool
}

// Option configures the Dev Authenticator.
type Option func(*Authenticator)

// WithToken adds an accepted dev bearer token.
func WithToken(token string) Option {
	return func(a *Authenticator) {
		a.devTokens[token] = true
	}
}

// New constructs a Dev Authenticator.
func New(defaultUserID auth.UserID, opts ...Option) *Authenticator {
	a := &Authenticator{
		defaultUserID: defaultUserID,
		devTokens: map[string]bool{
			"kz_dev":    true,
			"dev":       true,
			"dev_token": true,
		},
	}
	for _, opt := range opts {
		opt(a)
	}
	return a
}

// AuthenticateRequest implements auth.Request.
func (a *Authenticator) AuthenticateRequest(req *http.Request) (*auth.Response, bool, error) {
	// 1. Check for X-Dev-User-ID header
	if devUser := req.Header.Get("X-Dev-User-ID"); devUser != "" {
		return &auth.Response{
			Principal: &auth.Principal{
				UserID:   auth.UserID(devUser),
				Email:    devUser + "@kizen.local",
				Name:     "Dev Operator",
				Username: devUser,
			},
		}, true, nil
	}

	// 2. Check for Authorization: Bearer <dev_token>
	authHeader := req.Header.Get("Authorization")
	if authHeader == "" {
		return nil, false, nil
	}

	parts := strings.SplitN(authHeader, " ", 2)
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
		return nil, false, nil
	}

	token := strings.TrimSpace(parts[1])
	if a.devTokens[token] {
		return &auth.Response{
			Principal: &auth.Principal{
				UserID:   a.defaultUserID,
				Email:    string(a.defaultUserID) + "@kizen.local",
				Name:     "Dev Operator",
				Username: string(a.defaultUserID),
			},
		}, true, nil
	}

	return nil, false, nil
}
