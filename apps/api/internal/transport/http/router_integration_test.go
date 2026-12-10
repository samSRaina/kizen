package httptransport

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"uuid"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/samsraina/kizen/internal/adapters/repository/postgres"
	"github.com/samsraina/kizen/internal/domain/authn"
	"github.com/samsraina/kizen/internal/service"
	"github.com/samsraina/kizen/internal/transport/http/middleware"
)

func TestAPIBasePathMatchesOpenAPISpec(t *testing.T) {
	raw, err := os.ReadFile(filepath.Join("..", "..", "..", "..", "..", "api", "openapi-spec", "openapi.json"))
	if err != nil {
		t.Fatalf("read OpenAPI spec: %v", err)
	}
	var spec struct {
		Servers []struct {
			URL string `json:"url"`
		} `json:"servers"`
	}
	if err := json.Unmarshal(raw, &spec); err != nil {
		t.Fatalf("parse OpenAPI spec: %v", err)
	}
	if len(spec.Servers) == 0 {
		t.Fatal("openapi servers missing")
	}
	for _, srv := range spec.Servers {
		parsed, err := url.Parse(srv.URL)
		if err != nil {
			t.Fatalf("parse server URL %q: %v", srv.URL, err)
		}
		if parsed.Path != apiBasePath {
			t.Fatalf("server URL %q path = %q, want %q", srv.URL, parsed.Path, apiBasePath)
		}
	}
}

type testAuthenticator struct{}

func (testAuthenticator) Authenticate(r *http.Request) (*authn.Principal, error) {
	id := r.Header.Get("X-Test-Caller")
	if id == "" {
		return nil, nil
	}
	return &authn.Principal{UserID: id}, nil
}

func TestWorkspaceOwnership(t *testing.T) {
	dsn := os.Getenv("KIZEN_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set KIZEN_TEST_DATABASE_URL to a PostgreSQL test database with workspace migrations applied")
	}
	pool, err := pgxpool.New(t.Context(), dsn)
	if err != nil {
		t.Fatal("invalid PostgreSQL test connection configuration")
	}
	defer pool.Close()

	alice, bob := uuid.New().String(), uuid.New().String()
	defer func() {
		if _, err := pool.Exec(t.Context(), "DELETE FROM workspaces WHERE owner_id IN ($1, $2)", alice, bob); err != nil {
			t.Errorf("clean up test workspaces: %v", err)
		}
	}()

	router, err := NewRouter(RouterConfig{
		Server:      NewServer(service.NewWorkspaceService(postgres.NewWorkspaceRepository(pool)), pool.Ping),
		RequireAuth: middleware.NewAuthentication(testAuthenticator{}, slog.Default()).Require,
		WebOrigin:   "http://localhost:3000",
	})
	if err != nil {
		t.Fatal(err)
	}
	request := func(method, path, caller, body string, want int) []byte {
		t.Helper()
		req := httptest.NewRequestWithContext(t.Context(), method, "/api/v1"+path, strings.NewReader(body))
		req.Header.Set("X-Test-Caller", caller)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != want {
			t.Fatalf("%s %s: got %d, want %d: %s", method, path, rec.Code, want, rec.Body)
		}
		return rec.Body.Bytes()
	}

	request("GET", "/ws", "", "", 401)
	for _, name := range []string{"Studio", "Personal"} {
		payload := `{"name":" ` + name + ` ","default_hourly_rate":0}`
		body := request("POST", "/ws", alice, payload, 201)
		var created struct {
			ID      string `json:"id"`
			OwnerID string `json:"owner_id"`
			Name    string `json:"name"`
		}
		if err := json.Unmarshal(body, &created); err != nil {
			t.Fatal(err)
		}
		if created.OwnerID != alice || created.Name != name || created.ID == "" {
			t.Fatalf("unexpected workspace: %+v", created)
		}
		request("GET", "/ws/"+created.ID, alice, "", 200)
		request("GET", "/ws/"+created.ID, bob, "", 404)
	}

	var owned []struct {
		ID string `json:"id"`
	}
	if err := json.Unmarshal(request("GET", "/ws", alice, "", 200), &owned); err != nil || len(owned) != 2 {
		t.Fatalf("Alice's list: %+v, error: %v", owned, err)
	}
	if empty := request("GET", "/ws", bob, "", 200); strings.TrimSpace(string(empty)) != "[]" {
		t.Fatalf("Bob's list: %s", empty)
	}
}
