package project

import (
	"context"
	"uuid"
)

type Repository interface {
	Create(context.Context, Scope, Project) (Project, error)
	List(context.Context, Scope, bool) ([]Project, error)
	Get(context.Context, Scope, uuid.UUID) (Project, error)
	Update(ctx context.Context, scope Scope, projectID uuid.UUID, input UpdateInput) (Project, error)

	// Archive and any confirmed stop are atomic. A nil stint ID permits archival
	// only when the project contains no active stint. Restore preserves child state.
	Archive(ctx context.Context, scope Scope, projectID uuid.UUID, confirmedStintID *uuid.UUID) error
	Restore(ctx context.Context, scope Scope, projectID uuid.UUID) error
}
