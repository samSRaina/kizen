package httptransport

import (
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
	openapi "github.com/samsraina/kizen/internal/transport/http/gen"
	"github.com/samsraina/kizen/internal/transport/http/handler"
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

	strict := openapi.NewStrictHandlerWithOptions(cfg.Server, nil, openapi.StrictHTTPServerOptions{
		RequestErrorHandlerFunc: func(w http.ResponseWriter, r *http.Request, err error) { httpx.Write(w, r, 400, "invalid request") },
		ResponseErrorHandlerFunc: func(w http.ResponseWriter, r *http.Request, err error) {
			status, detail := handler.TaskProblem(err)
			if status == 500 {
				logger.ErrorContext(r.Context(), "API request failed", "request_id", chimw.GetReqID(r.Context()), "error", err)
			}
			httpx.Write(w, r, status, detail)
		},
	})
	// The generated wrapper binds path parameters before calling the strict handler.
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
		api.Get("/board", operations.GetBoard)
		api.Post("/board/{stintID}/heartbeat", operations.HeartbeatStint)
		api.Post("/board/{stintID}/stop", operations.StopStint)
		api.Get("/ws", operations.ListWorkspaces)
		api.With(middleware.JSONBody[openapi.CreateWorkspace]("description")).Post("/ws", operations.CreateWorkspace)
		api.Get("/ws/{workspaceID}", operations.GetWorkspace)
		api.With(middleware.JSONBody[openapi.UpdateWorkspace]("description")).Patch("/ws/{workspaceID}", operations.UpdateWorkspace)
		api.Post("/ws/{workspaceID}/archive", operations.ArchiveWorkspace)
		api.Post("/ws/{workspaceID}/restore", operations.RestoreWorkspace)
		api.Route("/ws/{workspaceID}/p", func(projects chi.Router) {
			projects.Get("/", operations.ListProjects)
			projects.With(middleware.JSONBody[openapi.CreateProject]("description")).Post("/", operations.CreateProject)
			projects.Get("/{projectID}", operations.GetProject)
			projects.With(middleware.JSONBody[openapi.UpdateProject]("description")).Patch("/{projectID}", operations.UpdateProject)
			projects.Post("/{projectID}/restore", operations.RestoreProject)
			projects.Post("/{projectID}/archive", operations.ArchiveProject)
			projects.Route("/{projectID}/stints", func(stints chi.Router) {
				stints.Get("/", operations.ListStints)
				stints.With(middleware.JSONBody[openapi.CreateManualStint]()).Post("/", operations.CreateManualStint)
				stints.With(middleware.JSONBody[openapi.StartProjectStint]()).Post("/start", operations.StartProjectStint)
				stints.Get("/{stintID}", operations.GetStint)
				stints.Get("/{stintID}/revisions", operations.ListStintRevisions)
				stints.With(middleware.JSONBody[openapi.ReviseStint]()).Post("/{stintID}/revisions", operations.ReviseStint)
			})
			projects.Route("/{projectID}/labels", func(labels chi.Router) {
				labels.Get("/", operations.ListLabels)
				labels.With(middleware.JSONBody[openapi.LabelName]()).Post("/", operations.CreateLabel)
				labels.With(middleware.JSONBody[openapi.LabelName]()).Patch("/{labelID}", operations.RenameLabel)
				labels.Delete("/{labelID}", operations.DeleteLabel)
			})
			projects.Route("/{projectID}/tasks", func(tasks chi.Router) {
				tasks.Get("/", operations.ListTasks)
				tasks.With(middleware.JSONBody[openapi.CreateTask]("priority", "start_date", "target_date")).Post("/", operations.CreateTask)
				tasks.Get("/{taskID}", operations.GetTask)
				tasks.With(middleware.JSONBody[openapi.UpdateTaskDetails]("priority", "start_date", "target_date")).Patch("/{taskID}", operations.UpdateTaskDetails)
				tasks.Delete("/{taskID}", operations.DeleteTask)
				tasks.Post("/{taskID}/restore", operations.RestoreTask)
				tasks.With(middleware.JSONBody[openapi.MoveTask]()).Post("/{taskID}/move", operations.MoveTask)
			})
		})
	})
	return r, nil
}
