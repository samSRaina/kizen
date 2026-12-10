package workspace

import (
	"context"
	"uuid"
)

type CreateInput struct {
	Name        string
	Description *string
	HourlyRate  int32
}

type UseCases interface {
	Create(ctx context.Context, ownerID string, input CreateInput) (Workspace, error)
	List(ctx context.Context, ownerID string) ([]Workspace, error)
	Get(ctx context.Context, ownerID string, workspaceID uuid.UUID) (Workspace, error)

	// Planned use cases. Enable each signature when its service method is implemented.
	// Rename(ctx context.Context, ownerID string, workspaceID uuid.UUID, name string) (Workspace, error)
	// SetBillingDetails(ctx context.Context, ownerID string, workspaceID uuid.UUID, client Client, currency string) (Workspace, error)
	// Archive(ctx context.Context, ownerID string, workspaceID uuid.UUID, confirmedStintID *uuid.UUID) error
	// Restore(ctx context.Context, ownerID string, workspaceID uuid.UUID) error
	// ListArchived(ctx context.Context, ownerID string) ([]Workspace, error)
}
