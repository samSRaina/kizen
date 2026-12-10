package middleware

import (
	"mime"
	"net/http"

	"github.com/samsraina/kizen/internal/transport/http/httpx"
)

// MaxJSONBodyBytes limits JSON request bodies to 64 KiB.
const MaxJSONBodyBytes = 64 << 10

// RequireJSONBody enforces an application/json Content-Type (415) and caps
// r.Body with http.MaxBytesReader at MaxJSONBodyBytes so downstream JSON
// binding fails fast on oversized payloads (413) in one pass.
func RequireJSONBody(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
		if err != nil || mediaType != "application/json" {
			httpx.Write(w, r, http.StatusUnsupportedMediaType, "Content-Type must be application/json")
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, MaxJSONBodyBytes)
		next.ServeHTTP(w, r)
	})
}
