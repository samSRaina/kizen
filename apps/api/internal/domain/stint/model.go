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

// Stint exposes the effective interval and the immutable original timestamps.
type Stint struct {
	ID            uuid.UUID
	OwnerID       string
	WorkspaceID   uuid.UUID
	ProjectID     uuid.UUID
	TaskID        *uuid.UUID
	Source        Source
	Description   *string
	CreatedAt     time.Time
	OriginalStart time.Time
	OriginalEnd   *time.Time
	Revision      int64
	Excluded      bool
	StartedAt     time.Time
	EndedAt       *time.Time
}

// ActiveWork identifies the stint to which presence signals and switches apply.
type ActiveWork struct {
	OwnerID    string
	StintID    uuid.UUID
	Revision   int64
	LastSeenAt time.Time
}

type Revision struct {
	StintID  uuid.UUID
	Revision int64
	Interval
	Excluded  bool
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
