package project

import (
	"context"
	"uuid"
)

type CreateInput struct {
	Name        string
	Description *string
}

type UseCases interface {
	Create(ctx context.Context, scope Scope, input CreateInput) (Project, error)
	// Get(ctx context.Context, scope Scope, id uuid.UUID) (Project, error)
	List(ctx context.Context, scope Scope) ([]Project, error)

	// Planned use cases. Enable each signature when its service method is implemented.

	// Rename(ctx context.Context, scope Scope, projectID uuid.UUID, name string) (Project, error)
	Archive(ctx context.Context, scope Scope, projectID uuid.UUID, confirmedStintID *uuid.UUID) error
	// Restore(ctx context.Context, scope Scope, projectID uuid.UUID) error
	// ListArchived(ctx context.Context, scope Scope) ([]Project, error)
	// ListLabels(ctx context.Context, scope Scope, projectID uuid.UUID) ([]Label, error)
	// CreateLabel(ctx context.Context, scope Scope, projectID uuid.UUID, name string) (Label, error)
	// RenameLabel(ctx context.Context, scope Scope, projectID, labelID uuid.UUID, name string) (Label, error)
	// RemoveLabel(ctx context.Context, scope Scope, projectID, labelID uuid.UUID) error
}
