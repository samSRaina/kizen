package stint

import (
	"context"
	"uuid"

	"github.com/samsraina/kizen/internal/domain/task"
)

type Filter struct {
	Interval
	IncludeExcluded bool
}

type ManualInput struct {
	Interval
	TaskID      *uuid.UUID
	Description *string
}

type StartInput struct {
	ExpectedRevision int64 // Owner board revision.
	Description      *string
}

type RevisionInput struct {
	ExpectedRevision int64 // Entry revision, initially zero.
	Interval
	Excluded bool
	Reason   string
}

type UseCases interface {
	List(ctx context.Context, scope task.Scope, filter Filter) ([]Stint, error)
	Get(ctx context.Context, scope task.Scope, id uuid.UUID) (Stint, error)
	CreateManual(ctx context.Context, scope task.Scope, input ManualInput) (Stint, error)
	Start(ctx context.Context, scope task.Scope, input StartInput) (Stint, error)
	Revise(ctx context.Context, scope task.Scope, id uuid.UUID, input RevisionInput) (Stint, error)
	History(ctx context.Context, scope task.Scope, id uuid.UUID) ([]Revision, error)
}
