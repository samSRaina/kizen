package middleware

import (
	"bytes"
	"context"
	"encoding/json/v2"
	"errors"
	"io"
	"mime"
	"net/http"

	"github.com/samsraina/kizen/internal/transport/http/httpx"
)

const MaxJSONBodyBytes = 64 << 10

type fieldsKey struct{}

// Present distinguishes explicit nulls from omissions after strict decoding.
func Present(ctx context.Context, name string) bool {
	fields, _ := ctx.Value(fieldsKey{}).(map[string]any)
	_, ok := fields[name]
	return ok
}

// Check the bounded object before the generated decoder, which otherwise
// accepts trailing data, duplicate keys and unknown fields.
func JSONBody[T any](nullable ...string) func(http.Handler) http.Handler {
	allowed := map[string]bool{}
	for _, name := range nullable {
		allowed[name] = true
	}
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			media, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
			if err != nil || media != "application/json" {
				httpx.Write(w, r, 415, "Content-Type must be application/json")
				return
			}
			raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, MaxJSONBodyBytes))
			if _, ok := errors.AsType[*http.MaxBytesError](err); ok {
				httpx.Write(w, r, 413, "request body too large")
				return
			}
			var fields map[string]any
			if err != nil || json.Unmarshal(raw, &fields) != nil || fields == nil || json.Unmarshal(raw, new(T), json.RejectUnknownMembers(true)) != nil {
				httpx.Write(w, r, 400, "invalid JSON object")
				return
			}
			for k, v := range fields {
				if v == nil && !allowed[k] {
					httpx.Write(w, r, 400, "field cannot be null")
					return
				}
			}
			r.Body = io.NopCloser(bytes.NewReader(raw))
			next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), fieldsKey{}, fields)))
		})
	}
}
