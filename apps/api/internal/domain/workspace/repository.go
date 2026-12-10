package workspace

import (
	"context"
	"uuid"
)

type Repository interface {
	Create(ctx context.Context, workspace Workspace) (Workspace, error)
	ListByOwner(ctx context.Context, ownerID string) ([]Workspace, error)
	GetByOwner(ctx context.Context, ownerID string, id uuid.UUID) (Workspace, error)
	// Rename(ctx context.Context, ownerID string, id uuid.UUID, name string) (Workspace, error)
	// SetBillingDetails(ctx context.Context, ownerID string, id uuid.UUID, client Client, currency string) (Workspace, error)
	//
	// // Archive must record the archive time and close any contained active stint
	// // atomically. A nil confirmation permits archival only if no stint is active
	// // in the workspace; a supplied ID must match the stint being stopped.
	// Archive(ctx context.Context, ownerID string, id uuid.UUID, confirmedStintID *uuid.UUID) error
	// Restore(ctx context.Context, ownerID string, id uuid.UUID) error
	// ListArchived(ctx context.Context, ownerID string) ([]Workspace, error)
}
