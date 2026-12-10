package httptransport

import (
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
	openapi "github.com/samsraina/kizen/internal/transport/http/gen"
	"github.com/samsraina/kizen/internal/transport/http/httpx"
	"github.com/samsraina/kizen/internal/transport/http/middleware"
)

const apiBasePath = "/api/v1"

type RouterConfig struct {
	Logger      *slog.Logger
	Server      openapi.StrictServerInterface
	RequireAuth func(http.Handler) http.Handler
	WebOrigin   string
}

func NewRouter(cfg RouterConfig) (*chi.Mux, error) {
	logger := cfg.Logger
	if logger == nil {
		logger = slog.Default()
	}
	cors, err := middleware.NewCORS(cfg.WebOrigin)
	if err != nil {
		return nil, err
	}

	strict := openapi.NewStrictHandler(cfg.Server, nil)
	// The generated wrapper binds path parameters before calling the strict handler. Understad from /docs/learn.md
	operations := openapi.ServerInterfaceWrapper{
		Handler: strict,
		ErrorHandlerFunc: func(w http.ResponseWriter, r *http.Request, err error) {
			httpx.Write(w, r, http.StatusBadRequest, err.Error())
		},
	}

	r := chi.NewRouter()
	r.Use(chimw.RequestID, middleware.RequestLog(logger), chimw.Recoverer, cors)
	r.Get("/healthz", strict.GetHealth)
	r.Head("/healthz", strict.HeadHealth)
	r.Route(apiBasePath, func(api chi.Router) {
		api.Use(cfg.RequireAuth)
		api.Get("/ws", operations.ListWorkspaces)
		api.With(middleware.RequireJSONBody).Post("/ws", operations.CreateWorkspace)
		api.Get("/ws/{workspaceID}", operations.GetWorkspace)
	})
	return r, nil
}
