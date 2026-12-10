package middleware

import (
	"cmp"
	"log/slog"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
)

func RequestLog(logger *slog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			wrapped := chimw.NewWrapResponseWriter(w, r.ProtoMajor)
			next.ServeHTTP(wrapped, r)
			status := cmp.Or(wrapped.Status(), http.StatusOK)
			route := chi.RouteContext(r.Context()).RoutePattern()
			if route == "/healthz" && status >= 200 && status < 300 {
				return
			}
			logger.InfoContext(r.Context(), "Request completed", "request_id", chimw.GetReqID(r.Context()), "method", r.Method, "route", cmp.Or(route, "unmatched"), "status", status, "duration_ms", float64(time.Since(start))/float64(time.Millisecond))
		})
	}
}
