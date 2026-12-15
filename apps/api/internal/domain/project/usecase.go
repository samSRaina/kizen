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
	Get(ctx context.Context, scope Scope, id uuid.UUID) (Project, error)
	List(ctx context.Context, scope Scope, archived bool) ([]Project, error)

	Update(ctx context.Context, scope Scope, projectID uuid.UUID, input UpdateInput) (Project, error)
	Archive(ctx context.Context, scope Scope, projectID uuid.UUID, confirmedStintID *uuid.UUID) error
	Restore(ctx context.Context, scope Scope, projectID uuid.UUID) error
}

// SetDescription distinguishes an explicit null (clear) from omission.
type UpdateInput struct {
	Name           *string
	Description    *string
	SetDescription bool
}
