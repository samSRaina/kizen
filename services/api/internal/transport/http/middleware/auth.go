package middleware

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/samSRaina/kizen/api/internal/domain/auth"
	"github.com/samSRaina/kizen/api/internal/transport/http/httpx"
)

// WithPrincipal injects an authenticated Principal into the context.
func WithPrincipal(ctx context.Context, p *auth.Principal) context.Context {
	return auth.WithPrincipal(ctx, p)
}

// PrincipalFromContext extracts the Principal from the context.
func PrincipalFromContext(ctx context.Context) (*auth.Principal, bool) {
	return auth.PrincipalFrom(ctx)
}

// Authenticate returns middleware that validates requests
// using auth.Request and attaches identity to context.
func Authenticate(authHandler auth.Request) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if authHandler == nil {
				httpx.Problem(w, http.StatusUnauthorized, "Unauthorized", "Authentication provider unavailable")
				return
			}

			resp, ok, err := authHandler.AuthenticateRequest(r)
			if err != nil || !ok || resp == nil || resp.Principal == nil {
				if err != nil {
					slog.WarnContext(r.Context(), "request authentication failed",
						slog.String("path", r.URL.Path),
						slog.Any("error", err),
					)
				}
				httpx.Problem(w, http.StatusUnauthorized, "Unauthorized", "Authentication credentials are missing or invalid")
				return
			}

			ctx := auth.WithPrincipal(r.Context(), resp.Principal)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}
