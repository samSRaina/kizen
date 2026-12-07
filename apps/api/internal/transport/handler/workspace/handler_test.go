package workspace_test

import (
	"context"
	"encoding/json/v2"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"

	application "github.com/samsraina/kizen/internal/application/workspace"
	"github.com/samsraina/kizen/internal/domain/authn"
	domain "github.com/samsraina/kizen/internal/domain/workspace"
	workspacehttp "github.com/samsraina/kizen/internal/transport/handler/workspace"
	httptransport "github.com/samsraina/kizen/internal/transport/http"
	"github.com/samsraina/kizen/internal/transport/http/middleware"
)

type testAuthenticator struct{}

func (testAuthenticator) Authenticate(r *http.Request) (*authn.Principal, error) {
	id := r.Header.Get("X-Test-Caller")
	if id == "" {
		return nil, nil
	}
	return &authn.Principal{UserID: id}, nil
}

func testRouter(t *testing.T, service workspacehttp.UseCases) http.Handler {
	t.Helper()
	router, err := httptransport.NewRouter(httptransport.RouterConfig{
		Server:      httptransport.NewServer(service, nil, nil, nil),
		RequireAuth: middleware.NewAuthentication(testAuthenticator{}, slog.Default()).Require,
		WebOrigin:   "http://localhost:3000",
	})
	if err != nil {
		t.Fatal(err)
	}
	return router
}

func TestWorkspaceValidation(t *testing.T) {
	router := testRouter(t, application.NewService(nil))

	for _, tc := range []struct {
		path, method, caller, contentType, body string
		status                                  int
	}{
		{"/api/v1/ws", "GET", "", "", "", 401},
		{"/api/v1/ws/not-a-uuid", "GET", "alice", "", "", 404},
		{"/api/v1/ws", "POST", "alice", "text/plain", `{"name":"Studio","default_hourly_rate":0}`, 415},
		{"/api/v1/ws", "POST", "alice", "application/json", `{"name":"  ","default_hourly_rate":0}`, 400},
		{"/api/v1/ws", "POST", "alice", "application/json", `{"name":"Studio","default_hourly_rate":-1}`, 400},
		{"/api/v1/ws", "POST", "alice", "application/json", `{"name":"Studio","default_hourly_rate":0,"owner_id":"bob"}`, 400},
		{"/api/v1/ws", "POST", "alice", "application/json", `{"name":"Studio","default_hourly_rate":0} {}`, 400},
		{"/api/v1/ws", "POST", "alice", "application/json", `{"name":"Studio"}`, 400},
		{"/api/v1/ws", "POST", "alice", "application/json", strings.Repeat(" ", (64<<10)+1), 413},
	} {
		req := httptest.NewRequestWithContext(t.Context(), tc.method, tc.path, strings.NewReader(tc.body))
		req.Header.Set("X-Test-Caller", tc.caller)
		req.Header.Set("Content-Type", tc.contentType)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != tc.status {
			t.Errorf("%s %s with %q: got %d, want %d", tc.method, tc.path, tc.body, rec.Code, tc.status)
		}
	}
}

type getServiceStub struct {
	workspacehttp.UseCases
	get func(context.Context, string, string) (domain.Workspace, error)
}

func (s getServiceStub) Get(ctx context.Context, ownerID, id string) (domain.Workspace, error) {
	return s.get(ctx, ownerID, id)
}

func TestWorkspaceHTTPUsesAuthenticatedOwner(t *testing.T) {
	router := testRouter(t, getServiceStub{get: func(_ context.Context, ownerID, id string) (domain.Workspace, error) {
		if ownerID != "alice" || id != "requested-id" {
			t.Fatalf("get called with owner %q and ID %q", ownerID, id)
		}
		return domain.Workspace{}, domain.ErrNotFound
	}})
	req := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/v1/ws/requested-id?owner_id=bob", nil)
	req.Header.Set("X-Test-Caller", "alice")
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("got %d, want 404", rec.Code)
	}
}

func TestWorkspaceResponse(t *testing.T) {
	when := time.Date(2026, 12, 5, 12, 0, 0, 0, time.UTC)
	router := testRouter(t, getServiceStub{get: func(_ context.Context, ownerID, id string) (domain.Workspace, error) {
		return domain.Workspace{ID: id, OwnerID: ownerID, Name: "Studio", HourlyRate: 85, CreatedAt: when, UpdatedAt: when}, nil
	}})
	req := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/v1/ws/example", nil)
	req.Header.Set("X-Test-Caller", "alice")
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || rec.Header().Get("Content-Type") != "application/json" {
		t.Fatalf("unexpected response: %d %v", rec.Code, rec.Header())
	}
	var got map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	want := map[string]any{
		"id": "example", "owner_id": "alice", "name": "Studio", "default_hourly_rate": float64(85),
		"description": nil, "created_at": "2026-12-05T12:00:00Z", "updated_at": "2026-12-05T12:00:00Z",
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("workspace response = %#v, want %#v", got, want)
	}
}
