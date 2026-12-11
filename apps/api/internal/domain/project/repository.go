package project

import (
	"context"
	"uuid"
)

type Repository interface {
	Create(context.Context, Scope, Project) (Project, error)
	List(context.Context, Scope) ([]Project, error)
	// Get(context.Context, Scope, uuid.UUID) (Project, error)
	// Rename(ctx context.Context, scope Scope, projectID uuid.UUID, name string) (Project, error)

	// Archive and any confirmed stop are atomic. A nil stint ID permits archival
	// only when the project contains no active stint. Restore preserves child state.
	Archive(ctx context.Context, scope Scope, projectID uuid.UUID, confirmedStintID *uuid.UUID) error
	// Restore(ctx context.Context, scope Scope, projectID uuid.UUID) error
	// ListArchived(ctx context.Context, scope Scope) ([]Project, error)

	// Removing a label also detaches it from tasks in the project.
	// ListLabels(ctx context.Context, scope Scope, projectID uuid.UUID) ([]Label, error)
	// CreateLabel(ctx context.Context, scope Scope, projectID uuid.UUID, name string) (Label, error)
	// RenameLabel(ctx context.Context, scope Scope, projectID, labelID uuid.UUID, name string) (Label, error)
	// RemoveLabel(ctx context.Context, scope Scope, projectID, labelID uuid.UUID) error
}
