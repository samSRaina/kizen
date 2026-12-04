package jwt

import (
	"context"
	"fmt"
	"net/http"
	"strings"
	"sync/atomic"
	"time"

	"github.com/jwx-go/jwkfetch/v4"
	"github.com/lestrrat-go/httprc/v3"
	"github.com/lestrrat-go/jwx/v4/jwk"
	"github.com/lestrrat-go/jwx/v4/jwt"
	"github.com/samSRaina/kizen/api/internal/domain/auth"
)

var _ auth.Request = (*Authenticator)(nil)

type Authenticator struct {
	cache       *jwkfetch.Cache
	jwksURL     string
	lastRefresh atomic.Int64 // unix nanos for rate-limiting on-demand refreshes
}

func NewAuthenticator(ctx context.Context, jwksURL string) (*Authenticator, error) {
	client := httprc.NewClient()
	cache, err := jwkfetch.NewCache(ctx, client)
	if err != nil {
		return nil, fmt.Errorf("create jwk cache: %w", err)
	}

	a := &Authenticator{
		cache:   cache,
		jwksURL: jwksURL,
	}

	if jwksURL == "" {
		return a, nil
	}

	// Register JWKS URL without blocking indefinitely, then attempt an immediate fetch.
	if err := cache.Register(
		ctx,
		jwksURL,
		jwkfetch.WithMinInterval(15*time.Minute),
		jwkfetch.WithWaitReady(false),
	); err != nil {
		return nil, fmt.Errorf("register jwks url: %w", err)
	}

	regCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
	_, err = cache.Refresh(regCtx, jwksURL)
	cancel()

	if err != nil {
		// Retry Refresh (never re-Register, which fails once URL is registered) until JWKS is ready.
		go func() {
			ticker := time.NewTicker(2 * time.Second)
			defer ticker.Stop()
			for {
				select {
				case <-ctx.Done():
					return
				case <-ticker.C:
					bgCtx, bgCancel := context.WithTimeout(ctx, 3*time.Second)
					_, refreshErr := cache.Refresh(bgCtx, jwksURL)
					bgCancel()
					if refreshErr == nil && cache.Ready(ctx, jwksURL) {
						return
					}
				}
			}
		}()
	}

	return a, nil
}

// AuthenticateRequest implements auth.Request.
func (a *Authenticator) AuthenticateRequest(req *http.Request) (*auth.Response, bool, error) {
	authHeader := req.Header.Get("Authorization")
	if authHeader == "" {
		return nil, false, nil
	}

	parts := strings.SplitN(authHeader, " ", 2)
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
		return nil, false, nil
	}

	rawToken := strings.TrimSpace(parts[1])
	if rawToken == "" {
		return nil, false, auth.ErrMissingToken
	}

	principal, err := a.authenticateToken(req.Context(), rawToken)
	if err != nil {
		return nil, false, err
	}

	return &auth.Response{
		Principal: principal,
	}, true, nil
}

func (a *Authenticator) tryOnDemandRefresh(ctx context.Context) (jwk.Set, error) {
	if a.jwksURL == "" {
		return nil, fmt.Errorf("empty jwks url")
	}
	now := time.Now().UnixNano()
	last := a.lastRefresh.Load()
	if now-last < int64(2*time.Second) {
		return a.cache.Fetch(ctx, a.jwksURL)
	}
	if !a.lastRefresh.CompareAndSwap(last, now) {
		return a.cache.Fetch(ctx, a.jwksURL)
	}
	refreshCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	return a.cache.Refresh(refreshCtx, a.jwksURL)
}

func (a *Authenticator) authenticateToken(ctx context.Context, rawToken string) (*auth.Principal, error) {
	if rawToken == "" {
		return nil, auth.ErrMissingToken
	}

	// 1. Get keys from memory cache; if not ready yet, trigger an immediate refresh
	keySet, err := a.cache.Fetch(ctx, a.jwksURL)
	if err != nil {
		keySet, err = a.tryOnDemandRefresh(ctx)
		if err != nil {
			return nil, fmt.Errorf("jwks unavailable: %w", err)
		}
	}

	// 2. Verify signature and check expiration
	tok, err := jwt.Parse([]byte(rawToken), jwt.WithKeySet(keySet))
	if err != nil {
		// Key might have rotated if web restarted; try one rate-limited refresh before rejecting
		if refreshedSet, fetchErr := a.tryOnDemandRefresh(ctx); fetchErr == nil {
			if retryTok, retryErr := jwt.Parse([]byte(rawToken), jwt.WithKeySet(refreshedSet)); retryErr == nil {
				tok = retryTok
				err = nil
			}
		}
	}
	if err != nil {
		return nil, auth.ErrInvalidToken
	}

	// 3. Read the user ID and email
	sub, _ := tok.Subject()
	email, _ := jwt.Get[string](tok, "email")
	name, _ := jwt.Get[string](tok, "name")

	return &auth.Principal{
		UserID: auth.UserID(sub),
		Email:  email,
		Name:   name,
	}, nil
}
