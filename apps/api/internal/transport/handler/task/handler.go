package task

import (
	"context"
	"errors"
	"uuid"

	domain "github.com/samsraina/kizen/internal/domain/task"
	api "github.com/samsraina/kizen/internal/transport/http/gen"
	"github.com/samsraina/kizen/internal/transport/http/middleware"
)

type UseCases interface {
	Create(ctx context.Context, scope domain.Scope, title string) (domain.Task, error)
	Get(ctx context.Context, scope domain.Scope, id uuid.UUID) (domain.Task, error)
	List(ctx context.Context, scope domain.Scope, deleted bool) ([]domain.Task, error)
	SetStatus(ctx context.Context, scope domain.Scope, id uuid.UUID, status domain.Status) (domain.Task, error)
	Restore(ctx context.Context, scope domain.Scope, id uuid.UUID) (domain.Task, error)
	Delete(ctx context.Context, scope domain.Scope, id uuid.UUID) error
}
type TaskHandler struct{ service UseCases }

func NewHandler(service UseCases) TaskHandler { return TaskHandler{service: service} }

func response(value domain.Task) api.Task {
	return api.Task{
		Id:        value.ID.String(),
		ProjectId: value.ProjectID.String(),
		Title:     value.Title,
		CreatedAt: value.CreatedAt,
		Status:    api.TaskStatus(value.Status),
		DeletedAt: value.DeletedAt,
	}
}
func taskScope(ownerID, workspaceID, projectID string) (domain.Scope, error) {
	ws, err := uuid.Parse(workspaceID)
	if err != nil {
		return domain.Scope{}, err
	}
	p, err := uuid.Parse(projectID)
	if err != nil {
		return domain.Scope{}, err
	}
	return domain.Scope{OwnerID: ownerID, WorkspaceID: ws, ProjectID: p}, nil
}

func (h TaskHandler) CreateTask(ctx context.Context, req api.CreateTaskRequestObject) (api.CreateTaskResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return api.CreateTask401TextResponse("authentication required\n"), nil
	}
	scope, err := taskScope(principal.UserID, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return api.CreateTask404TextResponse("resource not found\n"), nil
	}
	if req.Body == nil {
		return api.CreateTask400TextResponse("request body required\n"), nil
	}
	value, err := h.service.Create(ctx, scope, req.Body.Title)
	if errors.Is(err, domain.ErrNotFound) {
		return api.CreateTask404TextResponse("resource not found\n"), nil
	}
	if errors.Is(err, domain.ErrInvalidTitle) {
		return api.CreateTask400TextResponse(err.Error() + "\n"), nil
	}
	if err != nil {
		return nil, err
	}
	return api.CreateTask201JSONResponse(response(value)), nil
}

func (h TaskHandler) ListTasks(ctx context.Context, req api.ListTasksRequestObject) (api.ListTasksResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return api.ListTasks401TextResponse("authentication required\n"), nil
	}
	scope, err := taskScope(principal.UserID, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return api.ListTasks404TextResponse("resource not found\n"), nil
	}
	values, err := h.service.List(ctx, scope, req.Params.Deleted != nil && *req.Params.Deleted)
	if errors.Is(err, domain.ErrNotFound) {
		return api.ListTasks404TextResponse("resource not found\n"), nil
	}
	if err != nil {
		return nil, err
	}
	items := make(api.ListTasks200JSONResponse, len(values))
	for i, v := range values {
		items[i] = response(v)
	}
	return items, nil
}

func (h TaskHandler) GetTask(ctx context.Context, req api.GetTaskRequestObject) (api.GetTaskResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return api.GetTask401TextResponse("authentication required\n"), nil
	}
	scope, err := taskScope(principal.UserID, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return api.GetTask404TextResponse("resource not found\n"), nil
	}
	id, err := uuid.Parse(req.TaskID)
	if err != nil {
		return api.GetTask404TextResponse("resource not found\n"), nil
	}
	value, err := h.service.Get(ctx, scope, id)
	if errors.Is(err, domain.ErrNotFound) {
		return api.GetTask404TextResponse("resource not found\n"), nil
	}
	if err != nil {
		return nil, err
	}
	return api.GetTask200JSONResponse(response(value)), nil
}

func (h TaskHandler) SetTaskStatus(ctx context.Context, req api.SetTaskStatusRequestObject) (api.SetTaskStatusResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return api.SetTaskStatus401TextResponse("authentication required\n"), nil
	}
	scope, err := taskScope(principal.UserID, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return api.SetTaskStatus404TextResponse("resource not found\n"), nil
	}
	id, err := uuid.Parse(req.TaskID)
	if err != nil {
		return api.SetTaskStatus404TextResponse("resource not found\n"), nil
	}
	if req.Body == nil {
		return api.SetTaskStatus400TextResponse("request body required\n"), nil
	}
	value, err := h.service.SetStatus(ctx, scope, id, domain.Status(req.Body.Status))
	if errors.Is(err, domain.ErrNotFound) {
		return api.SetTaskStatus404TextResponse("resource not found\n"), nil
	}
	if errors.Is(err, domain.ErrInvalidStatus) {
		return api.SetTaskStatus400TextResponse(err.Error() + "\n"), nil
	}
	if err != nil {
		return nil, err
	}
	return api.SetTaskStatus200JSONResponse(response(value)), nil
}

func (h TaskHandler) DeleteTask(ctx context.Context, req api.DeleteTaskRequestObject) (api.DeleteTaskResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return api.DeleteTask401TextResponse("authentication required\n"), nil
	}
	scope, err := taskScope(principal.UserID, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return api.DeleteTask404TextResponse("resource not found\n"), nil
	}
	id, err := uuid.Parse(req.TaskID)
	if err != nil {
		return api.DeleteTask404TextResponse("resource not found\n"), nil
	}
	err = h.service.Delete(ctx, scope, id)
	if errors.Is(err, domain.ErrNotFound) {
		return api.DeleteTask404TextResponse("resource not found\n"), nil
	}
	if err != nil {
		return nil, err
	}
	return api.DeleteTask204Response{}, nil
}

func (h TaskHandler) RestoreTask(ctx context.Context, req api.RestoreTaskRequestObject) (api.RestoreTaskResponseObject, error) {
	principal, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return api.RestoreTask401TextResponse("authentication required\n"), nil
	}
	scope, err := taskScope(principal.UserID, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return api.RestoreTask404TextResponse("resource not found\n"), nil
	}
	id, err := uuid.Parse(req.TaskID)
	if err != nil {
		return api.RestoreTask404TextResponse("resource not found\n"), nil
	}
	value, err := h.service.Restore(ctx, scope, id)
	if errors.Is(err, domain.ErrNotFound) {
		return api.RestoreTask404TextResponse("resource not found\n"), nil
	}
	if err != nil {
		return nil, err
	}
	return api.RestoreTask200JSONResponse(response(value)), nil
}
