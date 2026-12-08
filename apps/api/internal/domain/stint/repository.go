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

// Manual entries and revisions must fall inside the project's and workspace's
// active periods. A revision preserves the original record and previous edits.
type EntryRepository interface {
	ListEntries(ctx context.Context, scope task.Scope, period Interval) ([]Stint, error)
	CreateManual(ctx context.Context, scope task.Scope, taskID *uuid.UUID, period Interval) (Stint, error)
	ReviseManual(ctx context.Context, scope task.Scope, stintID uuid.UUID, expectedRevision int64, period Interval, reason string) (ManualRevision, error)
	ManualHistory(ctx context.Context, scope task.Scope, stintID uuid.UUID) ([]ManualRevision, error)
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
