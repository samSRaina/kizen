package stint

// Planned service contract. Enable individual methods as they are implemented.
/*
import (
	"context"
	"uuid"

	"github.com/samsraina/kizen/internal/domain/task"
)

type UseCases interface {
	// Board
	State(ctx context.Context, ownerID string) (BoardState, error)
	MoveTask(ctx context.Context, scope task.Scope, move Move) (BoardState, error)
	Stop(ctx context.Context, ownerID string, command BoardCommand) (BoardState, error)

	// Presence
	RecordPresence(ctx context.Context, ownerID string, stintID uuid.UUID) error
	ExpireIfInactive(ctx context.Context, ownerID string, stintID uuid.UUID) (expired bool, err error)

	// Entry
	ListEntries(ctx context.Context, scope task.Scope, period Interval) ([]Stint, error)
	CreateManual(ctx context.Context, scope task.Scope, taskID *uuid.UUID, period Interval) (Stint, error)
	ReviseManual(ctx context.Context, scope task.Scope, stintID uuid.UUID, expectedRevision int64, period Interval, reason string) (ManualRevision, error)
	ManualHistory(ctx context.Context, scope task.Scope, stintID uuid.UUID) ([]ManualRevision, error)

	// Allocation
	ListOverlaps(ctx context.Context, ownerID string, period Interval) ([]Overlap, error)
	ListAllocations(ctx context.Context, ownerID string, period Interval) ([]Allocation, error)
	ReplaceAllocations(ctx context.Context, ownerID string, period Interval, expected, replacement []Allocation, reason string) (AllocationRevision, error)
	AllocationHistory(ctx context.Context, ownerID string, period Interval) ([]AllocationRevision, error)
}
*/
