package workspace

import "context"

type CreateInput struct {
	Name        string
	Description *string
	HourlyRate  int32
}

type UseCases interface {
	Create(ctx context.Context, ownerID string, input CreateInput) (Workspace, error)
	List(ctx context.Context, ownerID string) ([]Workspace, error)
	Get(ctx context.Context, ownerID, workspaceID string) (Workspace, error)

	// Planned use cases. Enable each signature when its service method is implemented.
	// Rename(ctx context.Context, ownerID, workspaceID string, name string) (Workspace, error)
	// SetBillingDetails(ctx context.Context, ownerID, workspaceID string, client Client, currency string) (Workspace, error)
	// Archive(ctx context.Context, ownerID, workspaceID string, confirmedStintID *string) error
	// Restore(ctx context.Context, ownerID, workspaceID string) error
	// ListArchived(ctx context.Context, ownerID string) ([]Workspace, error)
}
