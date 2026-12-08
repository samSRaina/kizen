package task

import (
	"context"
	"uuid"
)

type UseCases interface {
	Create(ctx context.Context, scope Scope, title string) (Task, error)
	Get(ctx context.Context, scope Scope, id uuid.UUID) (Task, error)
	List(ctx context.Context, scope Scope, deleted bool) ([]Task, error)
	SetStatus(ctx context.Context, scope Scope, id uuid.UUID, status Status) (Task, error)
	Restore(ctx context.Context, scope Scope, id uuid.UUID) (Task, error)
	Delete(ctx context.Context, scope Scope, id uuid.UUID) error

	// Planned use cases. Enable each signature when its service method is implemented.
	// UpdateDetails(ctx context.Context, scope Scope, taskID uuid.UUID, details Details) (Task, error)
	// ListLabels(ctx context.Context, scope Scope) ([]Label, error)
	// CreateLabel(ctx context.Context, scope Scope, name string) (Label, error)
	// RenameLabel(ctx context.Context, scope Scope, labelID uuid.UUID, name string) (Label, error)
	// RemoveLabel(ctx context.Context, scope Scope, labelID uuid.UUID) error
}
