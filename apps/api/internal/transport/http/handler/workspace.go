package handler

import (
	"context"
	"errors"
	"fmt"

	"github.com/samsraina/kizen/internal/domain/workspace"
	openapi "github.com/samsraina/kizen/internal/transport/http/gen"
	"github.com/samsraina/kizen/internal/transport/http/httpx"
	"github.com/samsraina/kizen/internal/transport/http/middleware"
)

type WorkspaceHandler struct {
	service workspace.UseCases
}

func NewWorkspaceHandler(service workspace.UseCases) *WorkspaceHandler {
	return &WorkspaceHandler{service: service}
}

func (h *WorkspaceHandler) CreateWorkspace(ctx context.Context, req openapi.CreateWorkspaceRequestObject) (openapi.CreateWorkspaceResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return openapi.CreateWorkspace401ApplicationProblemPlusJSONResponse{
			Problem401ApplicationProblemPlusJSONResponse: httpx.Unauthorized("authentication required"),
		}, nil
	}
	var rate int32
	if req.Body.DefaultHourlyRate != nil {
		rate = *req.Body.DefaultHourlyRate
	}
	ws, err := h.service.Create(ctx, principal.UserID, workspace.CreateInput{
		Name:        req.Body.Name,
		Description: req.Body.Description,
		HourlyRate:  rate,
	})
	if invalid, ok := errors.AsType[workspace.ValidationError](err); ok {
		return openapi.CreateWorkspace400ApplicationProblemPlusJSONResponse{
			Problem400ApplicationProblemPlusJSONResponse: httpx.BadRequest(invalid.Error()),
		}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("create workspace: %w", err)
	}
	return openapi.CreateWorkspace201JSONResponse(workspaceToResponse(ws)), nil
}

func (h *WorkspaceHandler) ListWorkspaces(ctx context.Context, req openapi.ListWorkspacesRequestObject) (openapi.ListWorkspacesResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return openapi.ListWorkspaces401ApplicationProblemPlusJSONResponse{
			Problem401ApplicationProblemPlusJSONResponse: httpx.Unauthorized("authentication required"),
		}, nil
	}
	workspaces, err := h.service.List(ctx, principal.UserID, req.Params.Archived != nil && *req.Params.Archived)
	if err != nil {
		return nil, fmt.Errorf("list workspaces: %w", err)
	}
	responses := make(openapi.ListWorkspaces200JSONResponse, len(workspaces))
	for i, ws := range workspaces {
		responses[i] = workspaceToResponse(ws)
	}
	return responses, nil
}

func (h *WorkspaceHandler) GetWorkspace(ctx context.Context, req openapi.GetWorkspaceRequestObject) (openapi.GetWorkspaceResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return openapi.GetWorkspace401ApplicationProblemPlusJSONResponse{
			Problem401ApplicationProblemPlusJSONResponse: httpx.Unauthorized("authentication required"),
		}, nil
	}
	ws, err := h.service.Get(ctx, principal.UserID, req.WorkspaceID)
	if errors.Is(err, workspace.ErrNotFound) {
		return openapi.GetWorkspace404ApplicationProblemPlusJSONResponse{
			Problem404ApplicationProblemPlusJSONResponse: httpx.NotFound("workspace not found"),
		}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("get workspace: %w", err)
	}
	return openapi.GetWorkspace200JSONResponse(workspaceToResponse(ws)), nil
}

func workspaceToResponse(ws workspace.Workspace) openapi.Workspace {
	return openapi.Workspace{
		Id:                ws.ID,
		OwnerId:           ws.OwnerID,
		Name:              ws.Name,
		Description:       ws.Description,
		DefaultHourlyRate: ws.HourlyRate,
		CreatedAt:         ws.CreatedAt,
		ArchivedAt:        ws.ArchivedAt,
		UpdatedAt:         ws.UpdatedAt,
	}
}

func (h *WorkspaceHandler) UpdateWorkspace(ctx context.Context, req openapi.UpdateWorkspaceRequestObject) (openapi.UpdateWorkspaceResponseObject, error) {
	p, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return openapi.UpdateWorkspace401ApplicationProblemPlusJSONResponse{Problem401ApplicationProblemPlusJSONResponse: httpx.Unauthorized("authentication required")}, nil
	}
	if req.Body == nil {
		return openapi.UpdateWorkspace400ApplicationProblemPlusJSONResponse{Problem400ApplicationProblemPlusJSONResponse: httpx.BadRequest("request body required")}, nil
	}

	v, err := h.service.Update(ctx, p.UserID, req.WorkspaceID, workspace.UpdateInput{
		Name:           req.Body.Name,
		HourlyRate:     req.Body.DefaultHourlyRate,
		Description:    req.Body.Description,
		SetDescription: middleware.Present(ctx, "description"),
	})
	switch {
	case errors.Is(err, workspace.ErrNotFound):
		return openapi.UpdateWorkspace404ApplicationProblemPlusJSONResponse{Problem404ApplicationProblemPlusJSONResponse: httpx.NotFound("workspace not found")}, nil
	case errors.Is(err, workspace.ErrArchived):
		return openapi.UpdateWorkspace409ApplicationProblemPlusJSONResponse(httpx.Details(409, workspace.ErrArchived.Error())), nil
	case err != nil:
		if invalid, ok := errors.AsType[workspace.ValidationError](err); ok {
			return openapi.UpdateWorkspace400ApplicationProblemPlusJSONResponse{Problem400ApplicationProblemPlusJSONResponse: httpx.BadRequest(invalid.Error())}, nil
		}
		return nil, fmt.Errorf("update workspace: %w", err)
	}
	return openapi.UpdateWorkspace200JSONResponse(workspaceToResponse(v)), nil
}

func (h *WorkspaceHandler) ArchiveWorkspace(ctx context.Context, req openapi.ArchiveWorkspaceRequestObject) (openapi.ArchiveWorkspaceResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return openapi.ArchiveWorkspace401ApplicationProblemPlusJSONResponse{
			Problem401ApplicationProblemPlusJSONResponse: httpx.Unauthorized("authentication required"),
		}, nil
	}
	err := h.service.Archive(ctx, principal.UserID, req.WorkspaceID, req.Params.ConfirmedStintId)
	if errors.Is(err, workspace.ErrStintConflict) {
		return openapi.ArchiveWorkspace409ApplicationProblemPlusJSONResponse(httpx.Details(409, workspace.ErrStintConflict.Error())), nil
	}
	if errors.Is(err, workspace.ErrNotFound) {
		return openapi.ArchiveWorkspace404ApplicationProblemPlusJSONResponse{
			Problem404ApplicationProblemPlusJSONResponse: httpx.NotFound("workspace not found"),
		}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("archive workspace: %w", err)
	}
	return openapi.ArchiveWorkspace204Response{}, nil
}

func (h *WorkspaceHandler) RestoreWorkspace(ctx context.Context, req openapi.RestoreWorkspaceRequestObject) (openapi.RestoreWorkspaceResponseObject, error) {
	p, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return openapi.RestoreWorkspace401ApplicationProblemPlusJSONResponse{Problem401ApplicationProblemPlusJSONResponse: httpx.Unauthorized("authentication required")}, nil
	}

	err := h.service.Restore(ctx, p.UserID, req.WorkspaceID)
	if errors.Is(err, workspace.ErrNotFound) {
		return openapi.RestoreWorkspace404ApplicationProblemPlusJSONResponse{Problem404ApplicationProblemPlusJSONResponse: httpx.NotFound("workspace not found")}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("restore workspace: %w", err)
	}
	return openapi.RestoreWorkspace204Response{}, nil
}
