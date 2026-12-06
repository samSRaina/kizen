package workspace

import (
	"context"
	"uuid"
)

type Repository interface {
	Create(ctx context.Context, workspace Workspace) (Workspace, error)
	ListByOwner(ctx context.Context, ownerID string) ([]Workspace, error)
	GetByOwner(ctx context.Context, ownerID string, id uuid.UUID) (Workspace, error)
}
