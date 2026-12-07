package project

import (
	"context"
	"errors"
	"uuid"

	domain "github.com/samsraina/kizen/internal/domain/project"
	api "github.com/samsraina/kizen/internal/transport/http/gen"
	"github.com/samsraina/kizen/internal/transport/http/middleware"
)

type UseCases interface {
	Create(ctx context.Context, scope domain.Scope, name string) (domain.Project, error)
	Get(ctx context.Context, scope domain.Scope, id uuid.UUID) (domain.Project, error)
	List(ctx context.Context, scope domain.Scope) ([]domain.Project, error)
}
type ProjectHandler struct{ service UseCases }

func NewHandler(service UseCases) ProjectHandler { return ProjectHandler{service: service} }

func response(value domain.Project) api.Project {
	return api.Project{
		Id:          value.ID.String(),
		WorkspaceId: value.WorkspaceID.String(),
		Name:        value.Name,
		CreatedAt:   value.CreatedAt,
	}
}

func (h ProjectHandler) CreateProject(ctx context.Context, req api.CreateProjectRequestObject) (api.CreateProjectResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return api.CreateProject401TextResponse("authentication required\n"), nil
	}
	workspaceID, err := uuid.Parse(req.WorkspaceID)
	if err != nil {
		return api.CreateProject404TextResponse("resource not found\n"), nil
	}
	scope := domain.Scope{OwnerID: principal.UserID, WorkspaceID: workspaceID}
	if req.Body == nil {
		return api.CreateProject400TextResponse("request body required\n"), nil
	}
	value, err := h.service.Create(ctx, scope, req.Body.Name)
	if errors.Is(err, domain.ErrNotFound) {
		return api.CreateProject404TextResponse("resource not found\n"), nil
	}
	if errors.Is(err, domain.ErrInvalidName) {
		return api.CreateProject400TextResponse(err.Error() + "\n"), nil
	}
	if err != nil {
		return nil, err
	}
	return api.CreateProject201JSONResponse(response(value)), nil
}

func (h ProjectHandler) ListProjects(ctx context.Context, req api.ListProjectsRequestObject) (api.ListProjectsResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return api.ListProjects401TextResponse("authentication required\n"), nil
	}
	workspaceID, err := uuid.Parse(req.WorkspaceID)
	if err != nil {
		return api.ListProjects404TextResponse("resource not found\n"), nil
	}
	scope := domain.Scope{OwnerID: principal.UserID, WorkspaceID: workspaceID}
	values, err := h.service.List(ctx, scope)
	if errors.Is(err, domain.ErrNotFound) {
		return api.ListProjects404TextResponse("resource not found\n"), nil
	}
	if err != nil {
		return nil, err
	}
	items := make(api.ListProjects200JSONResponse, len(values))
	for i, v := range values {
		items[i] = response(v)
	}
	return items, nil
}

func (h ProjectHandler) GetProject(ctx context.Context, req api.GetProjectRequestObject) (api.GetProjectResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return api.GetProject401TextResponse("authentication required\n"), nil
	}
	workspaceID, err := uuid.Parse(req.WorkspaceID)
	if err != nil {
		return api.GetProject404TextResponse("resource not found\n"), nil
	}
	scope := domain.Scope{OwnerID: principal.UserID, WorkspaceID: workspaceID}
	id, err := uuid.Parse(req.ProjectID)
	if err != nil {
		return api.GetProject404TextResponse("resource not found\n"), nil
	}
	value, err := h.service.Get(ctx, scope, id)
	if errors.Is(err, domain.ErrNotFound) {
		return api.GetProject404TextResponse("resource not found\n"), nil
	}
	if err != nil {
		return nil, err
	}
	return api.GetProject200JSONResponse(response(value)), nil
}
