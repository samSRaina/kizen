package middleware_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/samSRaina/kizen/api/internal/domain/auth"
	"github.com/samSRaina/kizen/api/internal/transport/http/middleware"
)

type mockAuthRequest struct {
	resp *auth.Response
	ok   bool
	err  error
}

func (m *mockAuthRequest) AuthenticateRequest(req *http.Request) (*auth.Response, bool, error) {
	return m.resp, m.ok, m.err
}

func TestAuthenticateMiddleware(t *testing.T) {
	dummyNext := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		principal, ok := middleware.PrincipalFromContext(r.Context())
		if !ok || principal == nil {
			t.Fatal("expected principal on context in next handler")
		}
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(principal.UserID))
	})

	t.Run("successful authentication injects principal", func(t *testing.T) {
		mockAuth := &mockAuthRequest{
			resp: &auth.Response{
				Principal: &auth.Principal{
					UserID: "usr_mock",
					Email:  "mock@kizen.local",
				},
			},
			ok: true,
		}

		mw := middleware.Authenticate(mockAuth)
		handler := mw(dummyNext)

		req := httptest.NewRequest(http.MethodGet, "/api/v1/ws", nil)
		rec := httptest.NewRecorder()

		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200 OK, got %d", rec.Code)
		}
		if body := rec.Body.String(); body != "usr_mock" {
			t.Fatalf("expected body usr_mock, got %q", body)
		}
	})

	t.Run("unmatched authentication returns 401", func(t *testing.T) {
		mockAuth := &mockAuthRequest{ok: false}

		mw := middleware.Authenticate(mockAuth)
		handler := mw(dummyNext)

		req := httptest.NewRequest(http.MethodGet, "/api/v1/ws", nil)
		rec := httptest.NewRecorder()

		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401 Unauthorized, got %d", rec.Code)
		}

		var prob map[string]any
		if err := json.Unmarshal(rec.Body.Bytes(), &prob); err != nil {
			t.Fatalf("expected json problem detail, got %v", err)
		}
		if prob["status"] != float64(401) {
			t.Fatalf("expected status 401, got %v", prob["status"])
		}
	})

	t.Run("nil authenticator safely returns 401 without panic", func(t *testing.T) {
		mw := middleware.Authenticate(nil)
		handler := mw(dummyNext)

		req := httptest.NewRequest(http.MethodGet, "/api/v1/ws", nil)
		rec := httptest.NewRecorder()

		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401 Unauthorized, got %d", rec.Code)
		}
	})
}
