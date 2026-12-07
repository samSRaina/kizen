package workspace

import (
	"context"
	"errors"
	"fmt"

	application "github.com/samsraina/kizen/internal/application/workspace"
	domain "github.com/samsraina/kizen/internal/domain/workspace"
	openapi "github.com/samsraina/kizen/internal/transport/http/gen"
	"github.com/samsraina/kizen/internal/transport/http/middleware"
)

type UseCases interface {
	Create(ctx context.Context, ownerID string, input application.CreateInput) (domain.Workspace, error)
	List(ctx context.Context, ownerID string) ([]domain.Workspace, error)
	Get(ctx context.Context, ownerID, workspaceID string) (domain.Workspace, error)
}

type Handler struct {
	service UseCases
}

func NewHandler(service UseCases) Handler {
	return Handler{service: service}
}

func (h Handler) CreateWorkspace(ctx context.Context, req openapi.CreateWorkspaceRequestObject) (openapi.CreateWorkspaceResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return openapi.CreateWorkspace401TextResponse("authentication required\n"), nil
	}
	if req.Body == nil || req.Body.DefaultHourlyRate == nil {
		return openapi.CreateWorkspace400TextResponse("name and a non-negative default_hourly_rate are required\n"), nil
	}
	ws, err := h.service.Create(ctx, principal.UserID, application.CreateInput{
		Name:        req.Body.Name,
		Description: req.Body.Description,
		HourlyRate:  *req.Body.DefaultHourlyRate,
	})
	if invalid, ok := errors.AsType[domain.ValidationError](err); ok {
		return openapi.CreateWorkspace400TextResponse(invalid.Error() + "\n"), nil
	}
	if err != nil {
		return nil, fmt.Errorf("create workspace: %w", err)
	}
	return openapi.CreateWorkspace201JSONResponse(toResponse(ws)), nil
}

func (h Handler) ListWorkspaces(ctx context.Context, _ openapi.ListWorkspacesRequestObject) (openapi.ListWorkspacesResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return openapi.ListWorkspaces401TextResponse("authentication required\n"), nil
	}
	workspaces, err := h.service.List(ctx, principal.UserID)
	if err != nil {
		return nil, fmt.Errorf("list workspaces: %w", err)
	}
	responses := make(openapi.ListWorkspaces200JSONResponse, len(workspaces))
	for i, ws := range workspaces {
		responses[i] = toResponse(ws)
	}
	return responses, nil
}

func (h Handler) GetWorkspace(ctx context.Context, req openapi.GetWorkspaceRequestObject) (openapi.GetWorkspaceResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return openapi.GetWorkspace401TextResponse("authentication required\n"), nil
	}
	ws, err := h.service.Get(ctx, principal.UserID, req.Id)
	if errors.Is(err, domain.ErrNotFound) {
		return openapi.GetWorkspace404TextResponse("404 page not found\n"), nil
	}
	if err != nil {
		return nil, fmt.Errorf("get workspace: %w", err)
	}
	return openapi.GetWorkspace200JSONResponse(toResponse(ws)), nil
}
