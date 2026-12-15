package handler

import (
	"context"
	"errors"
	"fmt"

	domain "github.com/samsraina/kizen/internal/domain/project"
	openapi "github.com/samsraina/kizen/internal/transport/http/gen"
	"github.com/samsraina/kizen/internal/transport/http/httpx"
	"github.com/samsraina/kizen/internal/transport/http/middleware"
)

type ProjectHandler struct {
	service domain.UseCases
}

func NewProjectHandler(service domain.UseCases) *ProjectHandler {
	return &ProjectHandler{service: service}
}

func (h *ProjectHandler) CreateProject(ctx context.Context, req openapi.CreateProjectRequestObject) (openapi.CreateProjectResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return openapi.CreateProject401ApplicationProblemPlusJSONResponse{
			Problem401ApplicationProblemPlusJSONResponse: httpx.Unauthorized("authentication required"),
		}, nil
	}
	scope := domain.Scope{OwnerID: principal.UserID, WorkspaceID: req.WorkspaceID}
	value, err := h.service.Create(ctx, scope, domain.CreateInput{
		Name:        req.Body.Name,
		Description: req.Body.Description,
	})
	if errors.Is(err, domain.ErrNotFound) {
		return openapi.CreateProject404ApplicationProblemPlusJSONResponse{
			Problem404ApplicationProblemPlusJSONResponse: httpx.NotFound("workspace not found"),
		}, nil
	}
	if errors.Is(err, domain.ErrInvalidName) || errors.Is(err, domain.ErrInvalidDescription) {
		return openapi.CreateProject400ApplicationProblemPlusJSONResponse{
			Problem400ApplicationProblemPlusJSONResponse: httpx.BadRequest(err.Error()),
		}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("create project: %w", err)
	}
	return openapi.CreateProject201JSONResponse(projectToResponse(value)), nil
}

func (h *ProjectHandler) ListProjects(ctx context.Context, req openapi.ListProjectsRequestObject) (openapi.ListProjectsResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return openapi.ListProjects401ApplicationProblemPlusJSONResponse{
			Problem401ApplicationProblemPlusJSONResponse: httpx.Unauthorized("authentication required"),
		}, nil
	}
	scope := domain.Scope{OwnerID: principal.UserID, WorkspaceID: req.WorkspaceID}
	values, err := h.service.List(ctx, scope)
	if errors.Is(err, domain.ErrNotFound) {
		return openapi.ListProjects404ApplicationProblemPlusJSONResponse{
			Problem404ApplicationProblemPlusJSONResponse: httpx.NotFound("workspace not found"),
		}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("list projects: %w", err)
	}
	items := make(openapi.ListProjects200JSONResponse, len(values))
	for i, v := range values {
		items[i] = projectToResponse(v)
	}
	return items, nil
}

func (h *ProjectHandler) ArchiveProject(ctx context.Context, req openapi.ArchiveProjectRequestObject) (openapi.ArchiveProjectResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return openapi.ArchiveProject401ApplicationProblemPlusJSONResponse{
			Problem401ApplicationProblemPlusJSONResponse: httpx.Unauthorized("authentication required"),
		}, nil
	}
	scope := domain.Scope{OwnerID: principal.UserID, WorkspaceID: req.WorkspaceID}
	err := h.service.Archive(ctx, scope, req.ProjectID, req.Params.ConfirmedStintId)
	if errors.Is(err, domain.ErrStintConflict) {
		return openapi.ArchiveProject409ApplicationProblemPlusJSONResponse(httpx.Details(409, domain.ErrStintConflict.Error())), nil
	}
	if errors.Is(err, domain.ErrNotFound) {
		return openapi.ArchiveProject404ApplicationProblemPlusJSONResponse{
			Problem404ApplicationProblemPlusJSONResponse: httpx.NotFound("project not found"),
		}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("archive project: %w", err)
	}
	return openapi.ArchiveProject204Response{}, nil
}

func projectToResponse(value domain.Project) openapi.Project {
	return openapi.Project{
		Id:          value.ID,
		WorkspaceId: value.WorkspaceID,
		Name:        value.Name,
		Description: value.Description,
		CreatedAt:   value.CreatedAt,
	}
}

// Deferred until GetProject is enabled.
//
// func (h *ProjectHandler) GetProject(ctx context.Context, req openapi.GetProjectRequestObject) (openapi.GetProjectResponseObject, error) {
// 	principal, ok := middleware.PrincipalFromContext(ctx)
// 	if !ok {
// 		return openapi.GetProject401ApplicationProblemPlusJSONResponse{
// 			Problem401ApplicationProblemPlusJSONResponse: httpx.Unauthorized("authentication required"),
// 		}, nil
// 	}
// 	scope := domain.Scope{OwnerID: principal.UserID, WorkspaceID: req.WorkspaceID}
// 	value, err := h.service.Get(ctx, scope, req.ProjectID)
// 	if errors.Is(err, domain.ErrNotFound) {
// 		return openapi.GetProject404ApplicationProblemPlusJSONResponse{
// 			Problem404ApplicationProblemPlusJSONResponse: httpx.NotFound("project not found"),
// 		}, nil
// 	}
// 	if err != nil {
// 		return nil, fmt.Errorf("get project: %w", err)
// 	}
// 	return openapi.GetProject200JSONResponse(projectToResponse(value)), nil
// }
