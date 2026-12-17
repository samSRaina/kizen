package stint

import (
	"context"
	"time"
	"uuid"

	"github.com/samsraina/kizen/internal/domain/task"
)

// BoardState uses an owner-wide revision covering board order and active work,
// including while idle. Presence heartbeats do not invalidate board commands.
type BoardState struct {
	Revision int64
	Active   *ActiveWork
}

type BoardCommand struct {
	OperationID      uuid.UUID
	ExpectedRevision int64
}

type Move struct {
	BoardCommand
	TaskID uuid.UUID
	Status task.Status
	// BeforeTaskID is a sibling in the destination column. Nil appends.
	BeforeTaskID *uuid.UUID
}

// BoardRepository commits the move, any displaced task, and stint changes at
// one instant. Identical retries replay the result before revision checks;
// reusing a key for a different command or supplying stale state conflicts.
type BoardRepository interface {
	State(ctx context.Context, ownerID string) (BoardState, error)
	MoveTask(ctx context.Context, scope task.Scope, move Move) (BoardState, error)
	Stop(ctx context.Context, ownerID string, command BoardCommand) (BoardState, error)
}

// PresenceRepository accepts signals only for the owner's current stint.
// Expire rechecks the latest signal and grace period atomically, then ends the
// stint at the last signal and returns the task to ToDo. A stale expiry is a no-op.
type PresenceRepository interface {
	Touch(ctx context.Context, ownerID string, stintID uuid.UUID) error
	Expire(ctx context.Context, ownerID string, stintID uuid.UUID, now time.Time) (expired bool, err error)
}

type EntryRepository interface {
	List(ctx context.Context, scope task.Scope, filter Filter) ([]Stint, error)
	Get(ctx context.Context, scope task.Scope, id uuid.UUID) (Stint, error)
	CreateManual(ctx context.Context, scope task.Scope, input ManualInput) (Stint, error)
	Start(ctx context.Context, scope task.Scope, input StartInput) (Stint, error)
	Revise(ctx context.Context, scope task.Scope, id uuid.UUID, input RevisionInput) (Stint, error)
	History(ctx context.Context, scope task.Scope, id uuid.UUID) ([]Revision, error)
}

// AllocationRepository reviews an owner's elapsed time across all workspaces.
// ReplaceAllocations compares the expected set and replaces it atomically for
// the review interval, preserving other intervals and reserved or issued time.
// It verifies ownership, prevents double allocation and records the actual diff.
type AllocationRepository interface {
	ListOverlaps(ctx context.Context, ownerID string, period Interval) ([]Overlap, error)
	ListAllocations(ctx context.Context, ownerID string, period Interval) ([]Allocation, error)
	ReplaceAllocations(ctx context.Context, ownerID string, period Interval, expected, replacement []Allocation, reason string) (AllocationRevision, error)
	AllocationHistory(ctx context.Context, ownerID string, period Interval) ([]AllocationRevision, error)
}
