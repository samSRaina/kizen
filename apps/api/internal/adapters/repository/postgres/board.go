package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"
	"uuid"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/samsraina/kizen/internal/adapters/repository/postgres/gen"
	"github.com/samsraina/kizen/internal/domain/task"
)

type boardTx struct {
	*gen.Queries
	owner    string
	revision int64
	now      time.Time
	active   gen.Stint
}

func (b *boardTx) lock(ctx context.Context) error {
	if err := b.EnsureBoard(ctx, b.owner); err != nil {
		return err
	}
	var err error
	b.revision, err = b.LockBoard(ctx, b.owner)
	if err != nil {
		return err
	}
	b.now, err = b.BoardTime(ctx)
	if err != nil {
		return err
	}
	b.active, err = b.ActiveStint(ctx, b.owner)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return err
	}
	if b.now.Sub(b.active.LastSeen.Time) >= 2*time.Minute {
		if err = b.stop(ctx, b.active.LastSeen.Time); err != nil {
			return err
		}
		b.revision++
		return b.BumpBoard(ctx, b.owner)
	}
	return nil
}

// Use the midpoint of a gap. Reindex only when two neighbors are adjacent.
func (b *boardTx) position(ctx context.Context, project uuid.UUID, status task.Status, id uuid.UUID, before *uuid.UUID) (int64, error) {
	args := gen.ColumnTailParams{ProjectID: uid(project), Status: string(status), ID: uid(id)}
	if before == nil {
		last, err := b.ColumnTail(ctx, args)
		return last + 1024, err
	}
	params := gen.ColumnGapParams{ProjectID: args.ProjectID, Status: args.Status, MovingID: args.ID, BeforeID: uid(*before)}
	gap, err := b.ColumnGap(ctx, params)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, task.ErrInvalidMove
	}
	if err != nil {
		return 0, err
	}
	if gap.UpperPos-gap.LowerPos <= 1 {
		if err = b.ReindexColumn(ctx, gen.ReindexColumnParams(args)); err != nil {
			return 0, err
		}
		gap, err = b.ColumnGap(ctx, params)
		if err != nil {
			return 0, err
		}
	}
	return gap.LowerPos + (gap.UpperPos-gap.LowerPos)/2, nil
}

func (b *boardTx) end(ctx context.Context, at time.Time) error {
	if !b.active.ID.Valid {
		return task.ErrConflict
	}
	b.active = gen.Stint{}
	return b.EndStint(ctx, gen.EndStintParams{OwnerID: b.owner, AtTime: at})
}

func (b *boardTx) stop(ctx context.Context, at time.Time) error {
	id := b.active.TaskID
	if !id.Valid {
		return b.end(ctx, at)
	}
	project := b.active.ProjectID
	v, err := b.load(ctx, project.Bytes, id.Bytes)
	if err != nil {
		return err
	}
	v.Status = task.ToDo
	head, err := b.ColumnHead(ctx, gen.ColumnHeadParams{ProjectID: project, Status: string(v.Status)})
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return err
	}
	v.Position = 1024
	if head.Valid {
		v.Position, err = b.position(ctx, v.ProjectID, v.Status, v.ID, new(uuid.UUID(head.Bytes)))
		if err != nil {
			return err
		}
	}
	if err = b.save(ctx, v); err != nil {
		return err
	}
	return b.end(ctx, at)
}

func (b *boardTx) start(ctx context.Context, id uuid.UUID) error {
	if b.active.ID.Valid {
		if err := b.stop(ctx, b.now); err != nil {
			return err
		}
	}
	return b.BeginStint(ctx, gen.BeginStintParams{OwnerID: b.owner, TaskID: uid(id), StartedAt: pgtype.Timestamptz{Time: b.now, Valid: true}})
}

func (r *TaskRepository) Move(ctx context.Context, s task.Scope, id uuid.UUID, in task.MoveInput) error {
	return r.scoped(ctx, s, true, func(b *boardTx) error {
		fingerprint := fmt.Sprintf("%s/%s/%s/%s/%v/%d", s.WorkspaceID, s.ProjectID, id, in.Status, in.Before, in.ExpectedRevision)
		key := gen.BoardMoveParams{OwnerID: s.OwnerID, OperationID: uid(in.OperationID)}
		old, err := b.BoardMove(ctx, key)
		if err == nil {
			if old != fingerprint {
				return task.ErrConflict
			}
			return nil
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		v, err := b.load(ctx, s.ProjectID, id)
		if err != nil {
			return err
		}
		if v.DeletedAt != nil {
			return task.ErrNotFound
		}
		if b.revision != in.ExpectedRevision {
			return task.ErrConflict
		}
		v.Position, err = b.position(ctx, s.ProjectID, in.Status, id, in.Before)
		if err != nil {
			return err
		}
		if in.Status != v.Status {
			if v.Status == task.InProgress {
				err = b.end(ctx, b.now)
			} else if in.Status == task.InProgress {
				err = b.start(ctx, id)
			}
			if err != nil {
				return err
			}
		}
		v.Status = in.Status
		if err = b.save(ctx, v); err != nil {
			return err
		}
		if err = b.RecordMove(ctx, gen.RecordMoveParams{OwnerID: s.OwnerID, OperationID: key.OperationID, Fingerprint: fingerprint}); err != nil {
			return err
		}
		return b.BumpBoard(ctx, s.OwnerID)
	})
}

func (r *TaskRepository) board(ctx context.Context, owner string, fn func(*boardTx) error) error {
	return pgx.BeginFunc(ctx, r.pool, func(tx pgx.Tx) error {
		b := &boardTx{Queries: gen.New(tx), owner: owner}
		if err := b.lock(ctx); err != nil {
			return err
		}
		return fn(b)
	})
}

func (r *TaskRepository) Board(ctx context.Context, owner string) (out task.Board, err error) {
	err = r.board(ctx, owner, func(b *boardTx) error {
		out.Revision = b.revision
		if b.active.ID.Valid {
			out.ActiveID = new(uuid.UUID(b.active.ID.Bytes))
			if b.active.TaskID.Valid {
				out.TaskID = new(uuid.UUID(b.active.TaskID.Bytes))
			}
		}
		return nil
	})
	return
}

func (r *TaskRepository) Heartbeat(ctx context.Context, owner string, id uuid.UUID) error {
	return r.board(ctx, owner, func(b *boardTx) error {
		if b.active.ID != uid(id) {
			return task.ErrConflict
		}
		return b.Pulse(ctx, owner)
	})
}

func (r *TaskRepository) Stop(ctx context.Context, owner string, id uuid.UUID) error {
	return r.board(ctx, owner, func(b *boardTx) error {
		if b.active.ID != uid(id) {
			ended, err := b.StintEnded(ctx, gen.StintEndedParams{OwnerID: owner, ID: uid(id)})
			if err != nil || ended {
				return err
			}
			return task.ErrConflict
		}
		if err := b.stop(ctx, b.now); err != nil {
			return err
		}
		return b.BumpBoard(ctx, owner)
	})
}

func (r *TaskRepository) Expire(ctx context.Context) error {
	owners, err := gen.New(r.pool).ExpiredOwners(ctx)
	if err != nil {
		return err
	}
	for _, owner := range owners {
		if _, err = r.Board(ctx, owner); err != nil {
			return err
		}
	}
	return nil
}
