package task

import (
	"context"
	"uuid"

	domain "github.com/samsraina/kizen/internal/domain/task"
)

type Service struct {
	repository domain.Repository
}

func NewService(repository domain.Repository) *Service {
	return &Service{repository: repository}
}

func (s *Service) Create(ctx context.Context, scope domain.Scope, title string) (domain.Task, error) {
	value, err := domain.New(scope.ProjectID, title)
	if err != nil {
		return domain.Task{}, err
	}
	return s.repository.Create(ctx, scope, value)
}

func (s *Service) List(ctx context.Context, scope domain.Scope, deleted bool) ([]domain.Task, error) {
	return s.repository.List(ctx, scope, deleted)
}

func (s *Service) Get(ctx context.Context, scope domain.Scope, id uuid.UUID) (domain.Task, error) {
	return s.repository.Get(ctx, scope, id)
}

func (s *Service) SetStatus(ctx context.Context, scope domain.Scope, id uuid.UUID, status domain.Status) (domain.Task, error) {
	if !status.Valid() {
		return domain.Task{}, domain.ErrInvalidStatus
	}
	return s.repository.SetStatus(ctx, scope, id, status)
}

func (s *Service) Delete(ctx context.Context, scope domain.Scope, id uuid.UUID) error {
	return s.repository.Delete(ctx, scope, id)
}

func (s *Service) Restore(ctx context.Context, scope domain.Scope, id uuid.UUID) (domain.Task, error) {
	return s.repository.Restore(ctx, scope, id)
}
