package workspace

import (
	"context"
	"uuid"

	domain "github.com/samsraina/kizen/internal/domain/workspace"
)

type CreateInput struct {
	Name        string
	Description *string
	HourlyRate  int32
}

type Service struct {
	repository domain.Repository
}

func NewService(repository domain.Repository) *Service {
	return &Service{repository: repository}
}

func (s *Service) Create(ctx context.Context, ownerID string, input CreateInput) (domain.Workspace, error) {
	ws, err := domain.New(ownerID, input.Name, input.Description, input.HourlyRate)
	if err != nil {
		return domain.Workspace{}, err
	}
	return s.repository.Create(ctx, ws)
}

func (s *Service) List(ctx context.Context, ownerID string) ([]domain.Workspace, error) {
	workspaces, err := s.repository.ListByOwner(ctx, ownerID)
	if workspaces == nil && err == nil {
		workspaces = []domain.Workspace{}
	}
	return workspaces, err
}

func (s *Service) Get(ctx context.Context, ownerID, workspaceID string) (domain.Workspace, error) {
	id, err := uuid.Parse(workspaceID)
	if err != nil {
		return domain.Workspace{}, domain.ErrNotFound
	}
	return s.repository.GetByOwner(ctx, ownerID, id)
}
