package workspace

import (
	"context"
	"uuid"
)

type Repository interface {
	Create(ctx context.Context, workspace Workspace) (Workspace, error)
	ListByOwner(ctx context.Context, ownerID string, archived bool) ([]Workspace, error)
	GetByOwner(ctx context.Context, ownerID string, id uuid.UUID) (Workspace, error)
	Update(ctx context.Context, ownerID string, workspaceID uuid.UUID, input UpdateInput) (Workspace, error)
	Archive(ctx context.Context, ownerID string, id uuid.UUID, confirmed *uuid.UUID) error
	Restore(ctx context.Context, ownerID string, id uuid.UUID) error
}
