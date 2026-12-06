package task

import (
	"context"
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
