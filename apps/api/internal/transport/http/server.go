package httptransport

import (
	"context"

	projecthttp "github.com/samsraina/kizen/internal/transport/handler/project"
	taskhttp "github.com/samsraina/kizen/internal/transport/handler/task"
	workspacehttp "github.com/samsraina/kizen/internal/transport/handler/workspace"
	openapi "github.com/samsraina/kizen/internal/transport/http/gen"
)

type server struct {
	workspacehttp.Handler
	projecthttp.ProjectHandler
	taskhttp.TaskHandler
	checkDB func(context.Context) error
}

func NewServer(workspaces workspacehttp.UseCases, projects projecthttp.UseCases, tasks taskhttp.UseCases, checkDB func(context.Context) error) openapi.StrictServerInterface {
	return server{
		Handler:        workspacehttp.NewHandler(workspaces),
		ProjectHandler: projecthttp.NewHandler(projects),
		TaskHandler:    taskhttp.NewHandler(tasks),
		checkDB:        checkDB,
	}
}

func (s server) GetHealth(ctx context.Context, _ openapi.GetHealthRequestObject) (openapi.GetHealthResponseObject, error) {
	if err := s.checkDB(ctx); err != nil {
		return openapi.GetHealth503TextResponse("database unavailable\n"), nil
	}
	return openapi.GetHealth204Response{}, nil
}

func (s server) HeadHealth(ctx context.Context, _ openapi.HeadHealthRequestObject) (openapi.HeadHealthResponseObject, error) {
	if err := s.checkDB(ctx); err != nil {
		return openapi.HeadHealth503TextResponse("database unavailable\n"), nil
	}
	return openapi.HeadHealth204Response{}, nil
}
