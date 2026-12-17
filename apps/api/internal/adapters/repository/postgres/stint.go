package postgres

import (
	"context"
	"errors"
	"uuid"

	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/samsraina/kizen/internal/adapters/repository/postgres/gen"
	"github.com/samsraina/kizen/internal/domain/stint"
	"github.com/samsraina/kizen/internal/domain/task"
)

type StintRepository struct{ tasks *TaskRepository }

var _ stint.EntryRepository = (*StintRepository)(nil)

func NewStintRepository(pool *pgxpool.Pool) *StintRepository {
	return &StintRepository{tasks: NewTaskRepository(pool)}
}

// Serialize overlap checks with task switches, expiry and both archive operations.
func (r *StintRepository) scoped(ctx context.Context, s task.Scope, write bool, fn func(*boardTx) error) error {
	err := r.tasks.scoped(ctx, s, write, fn)
	switch {
	case errors.Is(err, task.ErrNotFound):
		return stint.ErrNotFound
	case errors.Is(err, task.ErrConflict):
		return stint.ErrConflict
	}
	return err
}

func stintValue(s task.Scope, row gen.EffectiveStint) stint.Stint {
	v := stint.Stint{ID: row.ID.Bytes, OwnerID: s.OwnerID, WorkspaceID: s.WorkspaceID, ProjectID: s.ProjectID,
		Source: stint.Source(row.Source), Description: row.Description, CreatedAt: row.CreatedAt,
		StartedAt: row.StartedAt, OriginalStart: row.OriginalStart, Revision: row.Revision, Excluded: row.Excluded}
	if row.TaskID.Valid {
		v.TaskID = new(uuid.UUID(row.TaskID.Bytes))
	}
	if row.EndedAt.Valid {
		v.EndedAt = &row.EndedAt.Time
	}
	if row.OriginalEnd.Valid {
		v.OriginalEnd = &row.OriginalEnd.Time
	}
	return v
}

func (b *boardTx) entry(ctx context.Context, s task.Scope, id pgtype.UUID) (stint.Stint, error) {
	row, err := b.GetStint(ctx, gen.GetStintParams{OwnerID: s.OwnerID, ProjectID: uid(s.ProjectID), ID: id})
	if err != nil {
		return stint.Stint{}, err
	}
	return stintValue(s, row), nil
}

func (r *StintRepository) List(ctx context.Context, s task.Scope, f stint.Filter) (out []stint.Stint, err error) {
	f, err = f.Validated()
	if err != nil {
		return nil, err
	}
	err = r.scoped(ctx, s, false, func(b *boardTx) error {
		rows, e := b.ListStints(ctx, gen.ListStintsParams{OwnerID: s.OwnerID, ProjectID: uid(s.ProjectID), FromTime: f.Start, UntilTime: f.End, IncludeExcluded: f.IncludeExcluded})
		if e != nil {
			return e
		}
		out = make([]stint.Stint, len(rows))
		for i, row := range rows {
			out[i] = stintValue(s, row)
		}
		return nil
	})
	return
}

func (r *StintRepository) Get(ctx context.Context, s task.Scope, id uuid.UUID) (out stint.Stint, err error) {
	err = r.scoped(ctx, s, false, func(b *boardTx) error {
		v, e := b.entry(ctx, s, uid(id))
		out = v
		return e
	})
	return
}

func (b *boardTx) checkOverlap(ctx context.Context, i stint.Interval, ignore pgtype.UUID) error {
	overlap, err := b.StintOverlap(ctx, gen.StintOverlapParams{OwnerID: b.owner, StartTime: i.Start, EndTime: i.End, IgnoreID: ignore})
	if err != nil {
		return err
	}
	if overlap {
		return stint.ErrOverlap
	}
	return nil
}

func (r *StintRepository) CreateManual(ctx context.Context, s task.Scope, input stint.ManualInput) (out stint.Stint, err error) {
	err = r.scoped(ctx, s, true, func(b *boardTx) error {
		in, e := input.Validated(b.now)
		if e != nil {
			return e
		}
		var taskID pgtype.UUID
		if in.TaskID != nil {
			v, e := b.load(ctx, s.ProjectID, *in.TaskID)
			if e != nil {
				return e
			}
			if v.DeletedAt != nil {
				return stint.ErrNotFound
			}
			taskID = uid(*in.TaskID)
		}
		if e = b.checkOverlap(ctx, in.Interval, pgtype.UUID{}); e != nil {
			return e
		}
		id, e := b.InsertManualStint(ctx, gen.InsertManualStintParams{
			OwnerID: s.OwnerID, ProjectID: uid(s.ProjectID), TaskID: taskID, Description: in.Description,
			StartedAt: in.Start, EndedAt: pgtype.Timestamptz{Time: in.End, Valid: true}})
		if e != nil {
			return e
		}
		out, e = b.entry(ctx, s, id)
		return e
	})
	return
}

func (r *StintRepository) Start(ctx context.Context, s task.Scope, input stint.StartInput) (out stint.Stint, err error) {
	in, err := input.Validated()
	if err != nil {
		return out, err
	}
	err = r.scoped(ctx, s, true, func(b *boardTx) error {
		if b.revision != in.ExpectedRevision {
			return stint.ErrConflict
		}
		if b.active.ID.Valid {
			if e := b.stop(ctx, b.now); e != nil {
				return e
			}
		}
		id, e := b.StartProjectStint(ctx, gen.StartProjectStintParams{OwnerID: s.OwnerID, ProjectID: uid(s.ProjectID), StartedAt: b.now, Description: in.Description})
		if e != nil {
			return e
		}
		if e = b.BumpBoard(ctx, s.OwnerID); e != nil {
			return e
		}
		out, e = b.entry(ctx, s, id)
		return e
	})
	return
}

func (r *StintRepository) Revise(ctx context.Context, s task.Scope, id uuid.UUID, input stint.RevisionInput) (out stint.Stint, err error) {
	err = r.scoped(ctx, s, true, func(b *boardTx) error {
		in, e := input.Validated(b.now)
		if e != nil {
			return e
		}
		v, e := b.entry(ctx, s, uid(id))
		if e != nil {
			return e
		}
		if v.EndedAt == nil || v.Revision != in.ExpectedRevision {
			return stint.ErrConflict
		}
		if !in.Excluded {
			if e = b.checkOverlap(ctx, in.Interval, uid(id)); e != nil {
				return e
			}
		}
		e = b.AddStintRevision(ctx, gen.AddStintRevisionParams{StintID: uid(id), Revision: v.Revision + 1,
			StartedAt: in.Start, EndedAt: in.End, Excluded: in.Excluded, Reason: in.Reason, ChangedBy: s.OwnerID})
		if e != nil {
			return e
		}
		out, e = b.entry(ctx, s, uid(id))
		return e
	})
	return
}

func (r *StintRepository) History(ctx context.Context, s task.Scope, id uuid.UUID) (out []stint.Revision, err error) {
	err = r.scoped(ctx, s, false, func(b *boardTx) error {
		if _, e := b.entry(ctx, s, uid(id)); e != nil {
			return e
		}
		rows, e := b.StintHistory(ctx, gen.StintHistoryParams{OwnerID: s.OwnerID, ProjectID: uid(s.ProjectID), ID: uid(id)})
		if e != nil {
			return e
		}
		out = make([]stint.Revision, len(rows))
		for i, row := range rows {
			out[i] = stint.Revision{StintID: id, Revision: row.Revision, Interval: stint.Interval{Start: row.StartedAt, End: row.EndedAt},
				ChangedAt: row.ChangedAt, ChangedBy: row.ChangedBy, Reason: row.Reason, Excluded: row.Excluded}
		}
		return nil
	})
	return
}
