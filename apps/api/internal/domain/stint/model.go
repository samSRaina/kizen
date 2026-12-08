package stint

import (
	"time"
	"uuid"
)

type Source string

const (
	Automatic Source = "automatic"
	Manual    Source = "manual"
)

// Stint retains the original interval. An automatic stint can be open.
type Stint struct {
	ID          uuid.UUID
	OwnerID     string
	WorkspaceID uuid.UUID
	ProjectID   uuid.UUID
	TaskID      *uuid.UUID
	Source      Source
	StartedAt   time.Time
	EndedAt     *time.Time
}

// ActiveWork identifies the stint to which presence signals and switches apply.
type ActiveWork struct {
	OwnerID    string
	StintID    uuid.UUID
	Revision   int64
	LastSeenAt time.Time
}

type ManualRevision struct {
	StintID   uuid.UUID
	Revision  int64
	Before    Interval
	After     Interval
	ChangedBy string
	ChangedAt time.Time
	Reason    string
}

type Overlap struct {
	FirstStintID  uuid.UUID
	SecondStintID uuid.UUID
	Interval      Interval
}

// Allocation identifies the portion of a stint approved for hourly billing.
type Allocation struct {
	ID       uuid.UUID
	StintID  uuid.UUID
	Interval Interval
}

type AllocationRevision struct {
	OwnerID   string
	Before    []Allocation
	After     []Allocation
	ChangedBy string
	ChangedAt time.Time
	Reason    string
}
