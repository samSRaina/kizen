package task

import (
	"context"
	"github.com/samsraina/kizen/internal/domain/calendar"
	"uuid"
)

type Repository interface {
	Create(context.Context, Scope, Task) (Task, error)
	List(ctx context.Context, scope Scope, deleted bool) ([]Task, error)
	Get(context.Context, Scope, uuid.UUID) (Task, error)
	SetStatus(context.Context, Scope, uuid.UUID, Status) (Task, error)
	Delete(context.Context, Scope, uuid.UUID) error
	Restore(context.Context, Scope, uuid.UUID) (Task, error)
}

// Details is the complete editable task metadata. Status and position belong
// to the atomic board move operation.
type Details struct {
	Title                 string
	Description           string
	Priority              Priority
	StartDate, TargetDate *calendar.Date
	LabelIDs              []uuid.UUID
}

type DetailsRepository interface {
	UpdateDetails(ctx context.Context, scope Scope, taskID uuid.UUID, details Details) (Task, error)
}

// Labels belong to the scoped project. Removal also detaches the label from its tasks.
type LabelRepository interface {
	ListLabels(ctx context.Context, scope Scope) ([]Label, error)
	CreateLabel(ctx context.Context, scope Scope, name string) (Label, error)
	RenameLabel(ctx context.Context, scope Scope, labelID uuid.UUID, name string) (Label, error)
	RemoveLabel(ctx context.Context, scope Scope, labelID uuid.UUID) error
}
