package middleware

import (
	"errors"
	"net/http"
	"strings"

	"github.com/samsraina/kizen/internal/transport/http/httpx"
)

// NewCORS grants the configured web origin access to cookie-authenticated
// responses. The origin check also runs on actual requests before any writes.
func NewCORS(webOrigin string) (func(http.Handler) http.Handler, error) {
	if !strings.HasPrefix(webOrigin, "http://") && !strings.HasPrefix(webOrigin, "https://") {
		return nil, errors.New("TRUSTED_ORIGIN must be an HTTP or HTTPS origin")
	}
	protection := http.NewCrossOriginProtection()
	if err := protection.AddTrustedOrigin(webOrigin); err != nil {
		return nil, err
	}

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Add("Vary", "Origin")
			w.Header().Add("Vary", "Sec-Fetch-Site")
			origin := r.Header.Get("Origin")
			if (origin != "" && origin != webOrigin) || protection.Check(r) != nil {
				httpx.Write(w, r, http.StatusForbidden, "origin forbidden")
				return
			}
			if origin != "" {
				w.Header().Set("Access-Control-Allow-Origin", webOrigin)
				w.Header().Set("Access-Control-Allow-Credentials", "true")
			}
			if r.Method == http.MethodOptions && origin != "" && r.Header.Get("Access-Control-Request-Method") != "" {
				w.Header().Add("Vary", "Access-Control-Request-Method")
				w.Header().Add("Vary", "Access-Control-Request-Headers")
				w.Header().Set("Access-Control-Allow-Methods", "GET, HEAD, POST, PATCH, DELETE")
				w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
				w.WriteHeader(http.StatusNoContent)
				return
			}
			next.ServeHTTP(w, r)
		})
	}, nil
}
