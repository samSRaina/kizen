package task

import (
	"context"
	"uuid"

	"github.com/samsraina/kizen/internal/domain/project"
)

type Repository interface {
	BoardOperations
	LabelOperations
	// Create checks the owner and parent scope and verifies label membership.
	// InProgress creation must persist the task and switch active stints atomically.
	Create(context.Context, Scope, Task) (Task, error)
	List(ctx context.Context, scope Scope, deleted bool) ([]Task, error)
	Get(context.Context, Scope, uuid.UUID) (Task, error)
	UpdateDetails(ctx context.Context, scope Scope, taskID uuid.UUID, input UpdateDetailsInput) (Task, error)
	Delete(context.Context, Scope, uuid.UUID) error
	Restore(context.Context, Scope, uuid.UUID) (Task, error)
}

type BoardOperations interface {
	Move(context.Context, Scope, uuid.UUID, MoveInput) error
	Board(context.Context, string) (Board, error)
	Heartbeat(context.Context, string, uuid.UUID) error
	Stop(context.Context, string, uuid.UUID) error
}

type LabelOperations interface {
	ListLabels(context.Context, Scope) ([]project.Label, error)
	CreateLabel(context.Context, Scope, string) (project.Label, error)
	RenameLabel(context.Context, Scope, uuid.UUID, string) (project.Label, error)
	DeleteLabel(context.Context, Scope, uuid.UUID) error
}
