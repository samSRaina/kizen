package middleware

import (
	"context"
	"log/slog"
	"net/http"

	chimw "github.com/go-chi/chi/v5/middleware"

	"github.com/samsraina/kizen/internal/domain/authn"
	"github.com/samsraina/kizen/internal/transport/http/httpx"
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
				"request_id", chimw.GetReqID(r.Context()),
				"operation", "authenticate_request",
				"method", r.Method,
				"status", http.StatusBadGateway,
				"error", err.Error(),
			)
			httpx.Write(w, r, http.StatusBadGateway, "session verification unavailable")
			return
		case principal == nil:
			m.logger.DebugContext(r.Context(), "Request has no verified session", "request_id", chimw.GetReqID(r.Context()))
			httpx.Write(w, r, http.StatusUnauthorized, "authentication required")
			return
		case principal.UserID == "":
			m.logger.ErrorContext(r.Context(), "Authenticator returned an empty user ID",
				"request_id", chimw.GetReqID(r.Context()),
				"operation", "authenticate_request",
				"status", http.StatusInternalServerError,
			)
			httpx.Write(w, r, http.StatusInternalServerError, "authentication unavailable")
			return
		}

		ctx := context.WithValue(r.Context(), principalKey{}, *principal)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}
