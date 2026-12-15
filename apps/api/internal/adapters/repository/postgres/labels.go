package postgres

import (
	"context"
	"errors"
	"uuid"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/samsraina/kizen/internal/adapters/repository/postgres/gen"
	"github.com/samsraina/kizen/internal/domain/project"
	"github.com/samsraina/kizen/internal/domain/task"
)

func labelValue(row gen.Label) project.Label {
	return project.Label{ID: row.ID.Bytes, ProjectID: row.ProjectID.Bytes, Name: row.Name}
}

func labelError(err error) error {
	if e, ok := errors.AsType[*pgconn.PgError](err); ok && e.ConstraintName == "label_name" {
		return task.ErrConflict
	}
	return err
}

func (r *TaskRepository) ListLabels(ctx context.Context, s task.Scope) (out []project.Label, err error) {
	err = r.scoped(ctx, s, false, func(b *boardTx) error {
		rows, e := b.ListLabels(ctx, uid(s.ProjectID))
		if e != nil {
			return e
		}
		for _, row := range rows {
			out = append(out, labelValue(row))
		}
		return nil
	})
	return
}

func (r *TaskRepository) CreateLabel(ctx context.Context, s task.Scope, name string) (out project.Label, err error) {
	err = r.scoped(ctx, s, true, func(b *boardTx) error {
		row, e := b.CreateLabel(ctx, gen.CreateLabelParams{ProjectID: uid(s.ProjectID), Name: name})
		out = labelValue(row)
		return labelError(e)
	})
	return
}

func (r *TaskRepository) RenameLabel(ctx context.Context, s task.Scope, id uuid.UUID, name string) (out project.Label, err error) {
	err = r.scoped(ctx, s, true, func(b *boardTx) error {
		row, e := b.RenameLabel(ctx, gen.RenameLabelParams{ProjectID: uid(s.ProjectID), ID: uid(id), Name: name})
		out = labelValue(row)
		return labelError(e)
	})
	return
}

func (r *TaskRepository) DeleteLabel(ctx context.Context, s task.Scope, id uuid.UUID) error {
	return r.scoped(ctx, s, true, func(b *boardTx) error {
		n, e := b.DeleteLabel(ctx, gen.DeleteLabelParams{ProjectID: uid(s.ProjectID), ID: uid(id)})
		if e == nil && n == 0 {
			return task.ErrNotFound
		}
		return e
	})
}
