package postgres

import (
	"context"
	"errors"
	"time"
	"uuid"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/samsraina/kizen/internal/adapters/repository/postgres/gen"
	"github.com/samsraina/kizen/internal/domain/calendar"
	"github.com/samsraina/kizen/internal/domain/task"
)

type TaskRepository struct{ pool *pgxpool.Pool }

func NewTaskRepository(pool *pgxpool.Pool) *TaskRepository { return &TaskRepository{pool} }

func uid(id uuid.UUID) pgtype.UUID { return pgtype.UUID{Bytes: id, Valid: true} }

func date(d *calendar.Date) pgtype.Date {
	if d == nil {
		return pgtype.Date{}
	}
	return pgtype.Date{Time: time.Date(d.Year, d.Month, d.Day, 0, 0, 0, 0, time.UTC), Valid: true}
}

func domainDate(d pgtype.Date) *calendar.Date {
	if !d.Valid {
		return nil
	}
	y, m, day := d.Time.Date()
	return &calendar.Date{Year: y, Month: m, Day: day}
}

func taskValue(row gen.Task, labels []pgtype.UUID) task.Task {
	v := task.Task{ID: row.ID.Bytes, ProjectID: row.ProjectID.Bytes, Title: row.Title, Description: row.Description, Status: task.Status(row.Status), Priority: (*task.Priority)(row.Priority), StartDate: domainDate(row.StartDate), TargetDate: domainDate(row.TargetDate), CreatedAt: row.CreatedAt, Position: row.Position}
	if row.DeletedAt.Valid {
		v.DeletedAt = &row.DeletedAt.Time
	}
	for _, id := range labels {
		v.LabelIDs = append(v.LabelIDs, id.Bytes)
	}
	return v
}

// The parent lock keeps the ownership and archive checks valid through commit.
// Every writer locks the owner's board before touching any project.
func (r *TaskRepository) scoped(ctx context.Context, s task.Scope, write bool, fn func(*boardTx) error) error {
	err := pgx.BeginFunc(ctx, r.pool, func(tx pgx.Tx) error {
		b := &boardTx{Queries: gen.New(tx), owner: s.OwnerID}
		if write {
			if err := b.lock(ctx); err != nil {
				return err
			}
		}
		archived, err := b.TaskParent(ctx, gen.TaskParentParams{OwnerID: s.OwnerID, WorkspaceID: uid(s.WorkspaceID), ProjectID: uid(s.ProjectID)})
		if err != nil {
			return err
		}
		if write && (archived.ArchivedAt.Valid || archived.WorkspaceArchivedAt.Valid) {
			return task.ErrConflict
		}
		return fn(b)
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return task.ErrNotFound
	}
	return err
}

func (b *boardTx) load(ctx context.Context, project, id uuid.UUID) (task.Task, error) {
	row, err := b.GetTask(ctx, gen.GetTaskParams{ProjectID: uid(project), ID: uid(id)})
	if err != nil {
		return task.Task{}, err
	}
	return taskValue(row.Task, row.Labels), nil
}

func (r *TaskRepository) Get(ctx context.Context, s task.Scope, id uuid.UUID) (v task.Task, err error) {
	err = r.scoped(ctx, s, false, func(b *boardTx) error {
		var e error
		v, e = b.load(ctx, s.ProjectID, id)
		if v.DeletedAt != nil {
			return task.ErrNotFound
		}
		return e
	})
	return
}

func (r *TaskRepository) List(ctx context.Context, s task.Scope, deleted bool) (values []task.Task, err error) {
	err = r.scoped(ctx, s, false, func(b *boardTx) error {
		rows, e := b.ListTasks(ctx, gen.ListTasksParams{ProjectID: uid(s.ProjectID), Deleted: deleted})
		if e != nil {
			return e
		}
		values = make([]task.Task, len(rows))
		for i, row := range rows {
			values[i] = taskValue(row.Task, row.Labels)
		}
		return nil
	})
	return
}

func (b *boardTx) labels(ctx context.Context, v task.Task) error {
	if err := b.ClearLabels(ctx, gen.ClearLabelsParams{ProjectID: uid(v.ProjectID), TaskID: uid(v.ID)}); err != nil {
		return err
	}
	if len(v.LabelIDs) == 0 {
		return nil
	}
	ids := make([]pgtype.UUID, len(v.LabelIDs))
	for i, id := range v.LabelIDs {
		ids[i] = uid(id)
	}
	n, err := b.AttachLabels(ctx, gen.AttachLabelsParams{ProjectID: uid(v.ProjectID), TaskID: uid(v.ID), Ids: ids})
	if err == nil && n != int64(len(ids)) {
		return task.ErrInvalidLabels
	}
	return err
}

func (b *boardTx) save(ctx context.Context, v task.Task) error {
	var deleted pgtype.Timestamptz
	if v.DeletedAt != nil {
		deleted = pgtype.Timestamptz{Valid: true, Time: *v.DeletedAt}
	}
	_, err := b.SaveTask(ctx, gen.SaveTaskParams{ProjectID: uid(v.ProjectID), ID: uid(v.ID), Title: v.Title, Description: v.Description, Priority: (*string)(v.Priority), StartDate: date(v.StartDate), TargetDate: date(v.TargetDate), Status: string(v.Status), Position: v.Position, DeletedAt: deleted})
	return err
}

func (r *TaskRepository) Create(ctx context.Context, s task.Scope, v task.Task) (out task.Task, err error) {
	err = r.scoped(ctx, s, true, func(b *boardTx) error {
		pos, e := b.position(ctx, s.ProjectID, v.Status, uuid.UUID{}, nil)
		if e != nil {
			return e
		}
		row, e := b.CreateTask(ctx, gen.CreateTaskParams{ProjectID: uid(s.ProjectID), Title: v.Title, Description: v.Description, Priority: (*string)(v.Priority), StartDate: date(v.StartDate), TargetDate: date(v.TargetDate), Status: string(v.Status), Position: pos})
		if e != nil {
			return e
		}
		out = taskValue(row, nil)
		out.LabelIDs = v.LabelIDs
		if e = b.labels(ctx, out); e != nil {
			return e
		}
		if out.Status == task.InProgress {
			if e = b.start(ctx, out.ID); e != nil {
				return e
			}
		}
		return b.BumpBoard(ctx, s.OwnerID)
	})
	return
}

func (r *TaskRepository) UpdateDetails(ctx context.Context, s task.Scope, id uuid.UUID, in task.UpdateDetailsInput) (out task.Task, err error) {
	err = r.scoped(ctx, s, true, func(b *boardTx) error {
		v, e := b.load(ctx, s.ProjectID, id)
		if e != nil {
			return e
		}
		if v.DeletedAt != nil {
			return task.ErrNotFound
		}
		out, e = v.Edit(in)
		if e != nil {
			return e
		}
		if in.LabelIDs.Set {
			if e = b.labels(ctx, out); e != nil {
				return e
			}
		}
		return b.save(ctx, out)
	})
	return
}

func (r *TaskRepository) Delete(ctx context.Context, s task.Scope, id uuid.UUID) error {
	return r.scoped(ctx, s, true, func(b *boardTx) error {
		v, e := b.load(ctx, s.ProjectID, id)
		if e != nil || v.DeletedAt != nil {
			return e
		}
		if v.Status == task.InProgress {
			if e = b.end(ctx, b.now); e != nil {
				return e
			}
		}
		if e = b.save(ctx, v.Remove(b.now)); e != nil {
			return e
		}
		return b.BumpBoard(ctx, s.OwnerID)
	})
}

func (r *TaskRepository) Restore(ctx context.Context, s task.Scope, id uuid.UUID) (v task.Task, err error) {
	err = r.scoped(ctx, s, true, func(b *boardTx) error {
		var e error
		v, e = b.load(ctx, s.ProjectID, id)
		if e != nil || v.DeletedAt == nil {
			return e
		}
		v = v.Restore()
		v.Position, e = b.position(ctx, s.ProjectID, v.Status, id, nil)
		if e != nil {
			return e
		}
		if e = b.save(ctx, v); e != nil {
			return e
		}
		return b.BumpBoard(ctx, s.OwnerID)
	})
	return
}
