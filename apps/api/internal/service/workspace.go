package service

import (
	"context"
	"uuid"

	"github.com/samsraina/kizen/internal/domain/workspace"
)

type WorkspaceService struct {
	repository workspace.Repository
}

func NewWorkspaceService(repository workspace.Repository) *WorkspaceService {
	return &WorkspaceService{repository: repository}
}

func (s *WorkspaceService) Create(ctx context.Context, ownerID string, input workspace.CreateInput) (workspace.Workspace, error) {
	ws, err := workspace.New(ownerID, input.Name, input.Description, input.HourlyRate)
	if err != nil {
		return workspace.Workspace{}, err
	}
	return s.repository.Create(ctx, ws)
}

func (s *WorkspaceService) List(ctx context.Context, ownerID string) ([]workspace.Workspace, error) {
	workspaces, err := s.repository.ListByOwner(ctx, ownerID)
	if workspaces == nil && err == nil {
		workspaces = []workspace.Workspace{}
	}
	return workspaces, err
}

func (s *WorkspaceService) Get(ctx context.Context, ownerID string, workspaceID uuid.UUID) (workspace.Workspace, error) {
	return s.repository.GetByOwner(ctx, ownerID, workspaceID)
}
