package project

import (
	"context"
	"uuid"
)

type Repository interface {
	Create(context.Context, Scope, Project) (Project, error)
	List(context.Context, Scope) ([]Project, error)
	Get(context.Context, Scope, uuid.UUID) (Project, error)
}
