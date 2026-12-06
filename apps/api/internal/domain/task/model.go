package task

import (
	"time"
	"uuid"
)

type Task struct {
	ID        uuid.UUID
	ProjectID uuid.UUID
	Title     string
	Status    Status
	CreatedAt time.Time
	DeletedAt *time.Time
}

// Scope identifies the verified owner and the parent resources in the URL.
type Scope struct {
	OwnerID     string
	WorkspaceID uuid.UUID
	ProjectID   uuid.UUID
}

type Status string

const (
	Backlog    Status = "backlog"
	InProgress Status = "inprogress"
	Done       Status = "done"
)

func (s Status) Valid() bool {
	return s == Backlog || s == InProgress || s == Done
}
