package httptransport

import (
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"

	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
	openapi "github.com/samsraina/kizen/internal/transport/http/gen"
	"github.com/samsraina/kizen/internal/transport/http/middleware"
)

type RouterConfig struct {
	Server      openapi.StrictServerInterface
	RequireAuth func(http.Handler) http.Handler
	WebOrigin   string
}

func NewRouter(cfg RouterConfig) (*chi.Mux, error) {
	cors, err := middleware.NewCORS(cfg.WebOrigin)
	if err != nil {
		return nil, err
	}

	spec, err := openapi.GetSpec()
	if err != nil {
		return nil, fmt.Errorf("load API specification: %w", err)
	}
	if len(spec.Servers) == 0 {
		return nil, errors.New("API specification requires a server URL")
	}
	serverURL, err := url.Parse(spec.Servers[0].URL)
	if err != nil {
		return nil, fmt.Errorf("parse API server URL: %w", err)
	}
	if serverURL.Path == "" || serverURL.Path == "/" {
		return nil, errors.New("API server URL requires a version prefix")
	}

	strict := openapi.NewStrictHandlerWithOptions(cfg.Server, nil, openapi.StrictHTTPServerOptions{
		RequestErrorHandlerFunc: func(w http.ResponseWriter, _ *http.Request, _ error) {
			http.Error(w, "invalid request payload", http.StatusBadRequest)
		},
		ResponseErrorHandlerFunc: func(w http.ResponseWriter, r *http.Request, err error) {
			slog.ErrorContext(r.Context(), "API request failed", "request_id", chimw.GetReqID(r.Context()), "error", err)
			http.Error(w, "API operation failed", http.StatusInternalServerError)
		},
	})
	// The generated wrapper binds path parameters before calling the strict handler.
	operations := openapi.ServerInterfaceWrapper{
		Handler: strict,
		ErrorHandlerFunc: func(w http.ResponseWriter, _ *http.Request, err error) {
			http.Error(w, err.Error(), http.StatusBadRequest)
		},
	}

	r := chi.NewRouter()
	r.Use(chimw.RequestID, chimw.Recoverer, cors)
	r.Get("/healthz", strict.GetHealth)
	r.Head("/healthz", strict.HeadHealth)
	r.Route(serverURL.Path, func(api chi.Router) {
		api.Use(cfg.RequireAuth)
		api.Get("/ws", operations.ListWorkspaces)
		api.With(middleware.ValidateJSONBody[openapi.CreateWorkspaceJSONRequestBody]).Post("/ws", operations.CreateWorkspace)
		api.Get("/ws/{id}", operations.GetWorkspace)
		api.Route("/ws/{workspaceID}/p", func(projects chi.Router) {
			projects.Get("/", operations.ListProjects)
			projects.With(middleware.ValidateJSONBody[openapi.CreateProjectJSONRequestBody]).Post("/", operations.CreateProject)
			projects.Get("/{projectID}", operations.GetProject)
			projects.Route("/{projectID}/tasks", func(tasks chi.Router) {
				tasks.Get("/", operations.ListTasks)
				tasks.With(middleware.ValidateJSONBody[openapi.CreateTaskJSONRequestBody]).Post("/", operations.CreateTask)
				tasks.Get("/{taskID}", operations.GetTask)
				tasks.With(middleware.ValidateJSONBody[openapi.SetTaskStatusJSONRequestBody]).Patch("/{taskID}", operations.SetTaskStatus)
				tasks.Delete("/{taskID}", operations.DeleteTask)
				tasks.Post("/{taskID}/restore", operations.RestoreTask)
			})
		})
	})
	return r, nil
}
