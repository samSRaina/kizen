package middleware

import (
	"bytes"
	"encoding/json/v2"
	"errors"
	"io"
	"mime"
	"net/http"
)

func ValidateJSONBody[T any](next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
		if err != nil || mediaType != "application/json" {
			http.Error(w, "Content-Type must be application/json", http.StatusUnsupportedMediaType)
			return
		}

		limited := http.MaxBytesReader(w, r.Body, 64<<10)
		defer limited.Close()
		body, err := io.ReadAll(limited)
		if _, tooLarge := errors.AsType[*http.MaxBytesError](err); tooLarge {
			http.Error(w, "request payload is too large", http.StatusRequestEntityTooLarge)
			return
		}
		var payload T
		if err != nil || json.Unmarshal(body, &payload, json.RejectUnknownMembers(true)) != nil {
			http.Error(w, "invalid request payload", http.StatusBadRequest)
			return
		}
		r.Body = io.NopCloser(bytes.NewReader(body))
		next.ServeHTTP(w, r)
	})
}
