package httptransport

import (
	"context"

	"github.com/samsraina/kizen/internal/domain/project"
	"github.com/samsraina/kizen/internal/domain/workspace"
	openapi "github.com/samsraina/kizen/internal/transport/http/gen"
	"github.com/samsraina/kizen/internal/transport/http/handler"
)

type server struct {
	handler.HealthHandler
	handler.WorkspaceHandler
	handler.ProjectHandler
}

func NewServer(
	workspaces workspace.UseCases,
	projects project.UseCases,
	checkDB func(context.Context) error,
) openapi.StrictServerInterface {
	return server{
		HealthHandler:    handler.NewHealthHandler(checkDB),
		WorkspaceHandler: handler.NewWorkspaceHandler(workspaces),
		ProjectHandler:   handler.NewProjectHandler(projects),
	}
}
