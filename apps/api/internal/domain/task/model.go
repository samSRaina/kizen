package task

import (
	"time"
	"uuid"

	"github.com/samsraina/kizen/internal/domain/calendar"
)

type Task struct {
	ID          uuid.UUID
	ProjectID   uuid.UUID
	Title       string
	Status      Status
	CreatedAt   time.Time
	DeletedAt   *time.Time
	Description string
	Priority    Priority
	StartDate   *calendar.Date
	TargetDate  *calendar.Date
	Position    int64
	LabelIDs    []uuid.UUID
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
	ToDo       Status = "todo"
	Canceled   Status = "canceled"
	InProgress Status = "inprogress"
	Done       Status = "done"
)

func (s Status) Valid() bool {
	return s == Backlog || s == InProgress || s == Done
}

type Priority string

const (
	NoPriority Priority = ""
	Low        Priority = "low"
	Medium     Priority = "medium"
	High       Priority = "high"
	Critical   Priority = "critical"
)

type Label struct {
	ID        uuid.UUID
	ProjectID uuid.UUID
	Name      string
}
