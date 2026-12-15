package handler

import (
	"context"
	"time"
	"uuid"

	openapiTypes "github.com/oapi-codegen/runtime/types"
	"github.com/samsraina/kizen/internal/domain/calendar"
	"github.com/samsraina/kizen/internal/domain/project"
	domain "github.com/samsraina/kizen/internal/domain/task"
	oapi "github.com/samsraina/kizen/internal/transport/http/gen"
	"github.com/samsraina/kizen/internal/transport/http/middleware"
)

type TaskHandler struct {
	service domain.UseCases
}

func NewTaskHandler(svc domain.UseCases) *TaskHandler {
	return &TaskHandler{
		service: svc,
	}
}

func taskDateFromRequest(date *openapiTypes.Date) *calendar.Date {
	if date == nil {
		return nil
	}
	year, month, day := date.Time.Date()
	return &calendar.Date{Year: year, Month: month, Day: day}
}

func taskDateToResponse(date *calendar.Date) *openapiTypes.Date {
	if date == nil {
		return nil
	}
	return &openapiTypes.Date{Time: time.Date(date.Year, date.Month, date.Day, 0, 0, 0, 0, time.UTC)}
}

func taskToResponse(task domain.Task) oapi.Task {
	response := oapi.Task{
		Id:          task.ID,
		ProjectId:   task.ProjectID,
		Title:       task.Title,
		Description: task.Description,
		Status:      oapi.TaskStatus(task.Status),
		StartDate:   taskDateToResponse(task.StartDate),
		TargetDate:  taskDateToResponse(task.TargetDate),
		LabelIds:    task.LabelIDs,
		Position:    task.Position,
		CreatedAt:   task.CreatedAt,
		DeletedAt:   task.DeletedAt,
	}
	if task.Priority != nil {
		response.Priority = new(oapi.TaskPriority(*task.Priority))
	}
	if response.LabelIds == nil {
		response.LabelIds = []oapi.UUID{}
	}
	return response
}

func taskScope(ctx context.Context, workspace, project uuid.UUID) (domain.Scope, error) {
	p, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return domain.Scope{}, errNoSession
	}
	return domain.Scope{OwnerID: p.UserID, WorkspaceID: workspace, ProjectID: project}, nil
}

func labelResponse(v project.Label) oapi.ProjectLabel {
	return oapi.ProjectLabel{Id: v.ID, ProjectId: v.ProjectID, Name: v.Name}
}

func (h *TaskHandler) CreateTask(ctx context.Context, req oapi.CreateTaskRequestObject) (oapi.CreateTaskResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	if req.Body == nil {
		return nil, errMissingBody
	}

	b := req.Body
	in := domain.CreateInput{Title: b.Title, Description: b.Description, Priority: (*domain.Priority)(b.Priority), StartDate: taskDateFromRequest(b.StartDate), TargetDate: taskDateFromRequest(b.TargetDate)}
	if b.Status != nil {
		in.Status = domain.Status(*b.Status)
		if !in.Status.Valid() {
			return nil, domain.ErrInvalidStatus
		}
	}
	if b.LabelIds != nil {
		in.LabelIDs = *b.LabelIds
	}
	v, err := h.service.Create(ctx, scope, in)
	if err != nil {
		return nil, err
	}
	return oapi.CreateTask201JSONResponse(taskToResponse(v)), nil
}

func (h *TaskHandler) GetTask(ctx context.Context, req oapi.GetTaskRequestObject) (oapi.GetTaskResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	v, err := h.service.Get(ctx, scope, req.TaskID)
	if err != nil {
		return nil, err
	}
	return oapi.GetTask200JSONResponse(taskToResponse(v)), nil
}

func (h *TaskHandler) ListTasks(ctx context.Context, req oapi.ListTasksRequestObject) (oapi.ListTasksResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	v, err := h.service.List(ctx, scope, req.Params.Deleted != nil && *req.Params.Deleted)
	if err != nil {
		return nil, err
	}
	tasks := make([]oapi.Task, len(v))
	for i, item := range v {
		tasks[i] = taskToResponse(item)
	}
	return oapi.ListTasks200JSONResponse(tasks), nil
}

func (h *TaskHandler) DeleteTask(ctx context.Context, req oapi.DeleteTaskRequestObject) (oapi.DeleteTaskResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	if err := h.service.Delete(ctx, scope, req.TaskID); err != nil {
		return nil, err
	}
	return oapi.DeleteTask204Response{}, nil
}

func (h *TaskHandler) RestoreTask(ctx context.Context, req oapi.RestoreTaskRequestObject) (oapi.RestoreTaskResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	v, err := h.service.Restore(ctx, scope, req.TaskID)
	if err != nil {
		return nil, err
	}
	return oapi.RestoreTask200JSONResponse(taskToResponse(v)), nil
}

func (h *TaskHandler) UpdateTaskDetails(ctx context.Context, req oapi.UpdateTaskDetailsRequestObject) (oapi.UpdateTaskDetailsResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	if req.Body == nil {
		return nil, errMissingBody
	}

	b := req.Body
	var in domain.UpdateDetailsInput
	if b.Title != nil {
		in.Title.Set = true
		in.Title.Value = *b.Title
	}
	if b.Description != nil {
		in.Description.Set = true
		in.Description.Value = *b.Description
	}
	if b.LabelIds != nil {
		in.LabelIDs.Set = true
		in.LabelIDs.Value = *b.LabelIds
	}
	in.Priority.Set = b.Priority != nil || middleware.Present(ctx, "priority")
	in.Priority.Value = (*domain.Priority)(b.Priority)
	in.StartDate.Set = b.StartDate != nil || middleware.Present(ctx, "start_date")
	in.StartDate.Value = taskDateFromRequest(b.StartDate)
	in.TargetDate.Set = b.TargetDate != nil || middleware.Present(ctx, "target_date")
	in.TargetDate.Value = taskDateFromRequest(b.TargetDate)
	v, err := h.service.UpdateDetails(ctx, scope, req.TaskID, in)
	if err != nil {
		return nil, err
	}
	return oapi.UpdateTaskDetails200JSONResponse(taskToResponse(v)), nil
}

func (h *TaskHandler) ListLabels(ctx context.Context, req oapi.ListLabelsRequestObject) (oapi.ListLabelsResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	v, err := h.service.ListLabels(ctx, scope)
	if err != nil {
		return nil, err
	}
	labels := make([]oapi.ProjectLabel, len(v))
	for i, item := range v {
		labels[i] = labelResponse(item)
	}
	return oapi.ListLabels200JSONResponse(labels), nil
}

func (h *TaskHandler) CreateLabel(ctx context.Context, req oapi.CreateLabelRequestObject) (oapi.CreateLabelResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	if req.Body == nil {
		return nil, errMissingBody
	}
	v, err := h.service.CreateLabel(ctx, scope, req.Body.Name)
	if err != nil {
		return nil, err
	}
	return oapi.CreateLabel201JSONResponse(labelResponse(v)), nil
}

func (h *TaskHandler) RenameLabel(ctx context.Context, req oapi.RenameLabelRequestObject) (oapi.RenameLabelResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	if req.Body == nil {
		return nil, errMissingBody
	}
	v, err := h.service.RenameLabel(ctx, scope, req.LabelID, req.Body.Name)
	if err != nil {
		return nil, err
	}
	return oapi.RenameLabel200JSONResponse(labelResponse(v)), nil
}

func (h *TaskHandler) DeleteLabel(ctx context.Context, req oapi.DeleteLabelRequestObject) (oapi.DeleteLabelResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	if err := h.service.DeleteLabel(ctx, scope, req.LabelID); err != nil {
		return nil, err
	}
	return oapi.DeleteLabel204Response{}, nil
}

func (h *TaskHandler) MoveTask(ctx context.Context, req oapi.MoveTaskRequestObject) (oapi.MoveTaskResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	if req.Body == nil {
		return nil, errMissingBody
	}

	if !middleware.Present(ctx, "expected_revision") {
		return nil, errMissingBody
	}
	b := req.Body
	in := domain.MoveInput{Status: domain.Status(b.Status), Before: b.BeforeTaskId, ExpectedRevision: b.ExpectedRevision, OperationID: b.OperationId}
	if err := h.service.Move(ctx, scope, req.TaskID, in); err != nil {
		return nil, err
	}
	return oapi.MoveTask204Response{}, nil
}

func (h *TaskHandler) GetBoard(ctx context.Context, req oapi.GetBoardRequestObject) (oapi.GetBoardResponseObject, error) {
	p, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return nil, errNoSession
	}
	scope := p.UserID
	v, err := h.service.Board(ctx, scope)
	if err != nil {
		return nil, err
	}
	return oapi.GetBoard200JSONResponse(oapi.BoardState{Revision: v.Revision, ActiveStintId: v.ActiveID, TaskId: v.TaskID}), nil
}

func (h *TaskHandler) HeartbeatStint(ctx context.Context, req oapi.HeartbeatStintRequestObject) (oapi.HeartbeatStintResponseObject, error) {
	p, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return nil, errNoSession
	}
	scope := p.UserID
	if err := h.service.Heartbeat(ctx, scope, req.StintID); err != nil {
		return nil, err
	}
	return oapi.HeartbeatStint204Response{}, nil
}

func (h *TaskHandler) StopStint(ctx context.Context, req oapi.StopStintRequestObject) (oapi.StopStintResponseObject, error) {
	p, ok := middleware.PrincipalFromContext(ctx)
	if !ok {
		return nil, errNoSession
	}
	scope := p.UserID
	if err := h.service.Stop(ctx, scope, req.StintID); err != nil {
		return nil, err
	}
	return oapi.StopStint204Response{}, nil
}
