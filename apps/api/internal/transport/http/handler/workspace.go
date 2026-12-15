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

func (h *WorkspaceHandler) ListWorkspaces(ctx context.Context, _ openapi.ListWorkspacesRequestObject) (openapi.ListWorkspacesResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return openapi.ListWorkspaces401ApplicationProblemPlusJSONResponse{
			Problem401ApplicationProblemPlusJSONResponse: httpx.Unauthorized("authentication required"),
		}, nil
	}
	workspaces, err := h.service.List(ctx, principal.UserID)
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
		UpdatedAt:         ws.UpdatedAt,
	}
}
