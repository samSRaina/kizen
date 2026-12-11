package service

import (
	"context"
	"uuid"

	domain "github.com/samsraina/kizen/internal/domain/project"
)

type Service struct {
	repository domain.Repository
}

func NewService(repository domain.Repository) *Service {
	return &Service{repository: repository}
}

func (s *Service) Create(ctx context.Context, scope domain.Scope, input domain.CreateInput) (domain.Project, error) {
	value, err := domain.New(scope.WorkspaceID, input.Name, input.Description)
	if err != nil {
		return domain.Project{}, err
	}
	return s.repository.Create(ctx, scope, value)
}

func (s *Service) List(ctx context.Context, scope domain.Scope) ([]domain.Project, error) {
	return s.repository.List(ctx, scope)
}

func (s *Service) Archive(ctx context.Context, scope domain.Scope, projectID uuid.UUID, confirmedStintID *uuid.UUID) error {
	return s.repository.Archive(ctx, scope, projectID, confirmedStintID)
}

//
// func (s *Service) Get(ctx context.Context, scope domain.Scope, id uuid.UUID) (domain.Project, error) {
// 	return s.repository.Get(ctx, scope, id)
// }
