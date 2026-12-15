package task

import (
	"context"
	"uuid"

	"github.com/samsraina/kizen/internal/domain/calendar"
)

type UseCases interface {
	BoardOperations
	LabelOperations
	Create(context.Context, Scope, CreateInput) (Task, error)
	Get(ctx context.Context, scope Scope, id uuid.UUID) (Task, error)
	List(ctx context.Context, scope Scope, deleted bool) ([]Task, error)
	Restore(ctx context.Context, scope Scope, id uuid.UUID) (Task, error)
	Delete(ctx context.Context, scope Scope, id uuid.UUID) error
	UpdateDetails(ctx context.Context, scope Scope, taskID uuid.UUID, input UpdateDetailsInput) (Task, error)
}

type CreateInput struct {
	Title       string
	Description *string
	Status      Status
	Priority    *Priority
	StartDate   *calendar.Date
	TargetDate  *calendar.Date
	LabelIDs    []uuid.UUID
}

// Scope identifies the verified owner and the parent resources in the URL.
type Scope struct {
	OwnerID     string
	WorkspaceID uuid.UUID
	ProjectID   uuid.UUID
}

// Change distinguishes an omitted field from an explicit clear.
type Change[T any] struct {
	Set   bool
	Value T
}

type UpdateDetailsInput struct {
	Title, Description    Change[string]
	Priority              Change[*Priority]
	StartDate, TargetDate Change[*calendar.Date]
	LabelIDs              Change[[]uuid.UUID]
}

type MoveInput struct {
	Status           Status
	Before           *uuid.UUID
	ExpectedRevision int64
	OperationID      uuid.UUID
}

type Board struct {
	Revision         int64
	ActiveID, TaskID *uuid.UUID
}
