package service

import (
	"context"
	"strings"
	"uuid"

	"github.com/samsraina/kizen/internal/domain/project"
	"github.com/samsraina/kizen/internal/domain/task"
)

type TaskService struct{ repo task.Repository }

func NewTaskService(repo task.Repository) *TaskService { return &TaskService{repo} }

func (s *TaskService) Create(ctx context.Context, scope task.Scope, in task.CreateInput) (task.Task, error) {
	v, err := task.New(scope.ProjectID, in)
	if err != nil {
		return task.Task{}, err
	}
	return s.repo.Create(ctx, scope, v)
}

func (s *TaskService) Get(ctx context.Context, scope task.Scope, id uuid.UUID) (task.Task, error) {
	return s.repo.Get(ctx, scope, id)
}

func (s *TaskService) List(ctx context.Context, scope task.Scope, deleted bool) ([]task.Task, error) {
	return s.repo.List(ctx, scope, deleted)
}

func (s *TaskService) UpdateDetails(ctx context.Context, scope task.Scope, id uuid.UUID, in task.UpdateDetailsInput) (task.Task, error) {
	return s.repo.UpdateDetails(ctx, scope, id, in)
}

func (s *TaskService) Delete(ctx context.Context, scope task.Scope, id uuid.UUID) error {
	return s.repo.Delete(ctx, scope, id)
}

func (s *TaskService) Restore(ctx context.Context, scope task.Scope, id uuid.UUID) (task.Task, error) {
	return s.repo.Restore(ctx, scope, id)
}

func (s *TaskService) Move(ctx context.Context, scope task.Scope, id uuid.UUID, in task.MoveInput) error {
	if !in.Status.Valid() || in.OperationID == (uuid.UUID{}) || in.ExpectedRevision < 0 || in.Before != nil && *in.Before == id {
		return task.ErrInvalidMove
	}
	return s.repo.Move(ctx, scope, id, in)
}

func (s *TaskService) Board(ctx context.Context, owner string) (task.Board, error) {
	return s.repo.Board(ctx, owner)
}

func (s *TaskService) Stop(ctx context.Context, owner string, id uuid.UUID) error {
	return s.repo.Stop(ctx, owner, id)
}

func (s *TaskService) Heartbeat(ctx context.Context, owner string, id uuid.UUID) error {
	return s.repo.Heartbeat(ctx, owner, id)
}

func (s *TaskService) ListLabels(ctx context.Context, scope task.Scope) ([]project.Label, error) {
	return s.repo.ListLabels(ctx, scope)
}

func (s *TaskService) CreateLabel(ctx context.Context, scope task.Scope, name string) (project.Label, error) {
	name = strings.TrimSpace(name)
	if name == "" || strings.ContainsRune(name, 0) {
		return project.Label{}, task.ErrLabel
	}
	return s.repo.CreateLabel(ctx, scope, name)
}

func (s *TaskService) RenameLabel(ctx context.Context, scope task.Scope, id uuid.UUID, name string) (project.Label, error) {
	name = strings.TrimSpace(name)
	if name == "" || strings.ContainsRune(name, 0) {
		return project.Label{}, task.ErrLabel
	}
	return s.repo.RenameLabel(ctx, scope, id, name)
}

func (s *TaskService) DeleteLabel(ctx context.Context, scope task.Scope, id uuid.UUID) error {
	return s.repo.DeleteLabel(ctx, scope, id)
}
