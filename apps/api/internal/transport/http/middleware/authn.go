package middleware

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/samsraina/kizen/internal/domain/authn"
)

// Authenticator resolves the credentials on one HTTP request.
type Authenticator interface {
	Authenticate(*http.Request) (*authn.Principal, error)
}

type Authentication struct {
	auth   Authenticator
	logger *slog.Logger
}

func NewAuthentication(auth Authenticator, logger *slog.Logger) *Authentication {
	return &Authentication{auth: auth, logger: logger}
}

type principalKey struct{}

func PrincipalFromContext(ctx context.Context) (authn.Principal, bool) {
	principal, ok := ctx.Value(principalKey{}).(authn.Principal)
	return principal, ok
}

func (m *Authentication) Require(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")

		principal, err := m.auth.Authenticate(r)
		switch {
		case err != nil:
			if r.Context().Err() != nil {
				return
			}
			m.logger.ErrorContext(r.Context(), "Session verification failed",
				"operation", "authenticate_request",
				"method", r.Method,
				"status", http.StatusBadGateway,
				"error", err.Error(),
			)
			http.Error(w, "session verification unavailable", http.StatusBadGateway)
			return
		case principal == nil:
			http.Error(w, "authentication required", http.StatusUnauthorized)
			return
		case principal.UserID == "":
			m.logger.ErrorContext(r.Context(), "Authenticator returned an empty user ID",
				"operation", "authenticate_request",
				"status", http.StatusInternalServerError,
			)
			http.Error(w, "authentication unavailable", http.StatusInternalServerError)
			return
		}

		ctx := context.WithValue(r.Context(), principalKey{}, *principal)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}
