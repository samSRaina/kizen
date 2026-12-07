package task

import (
	"context"
	"errors"
	"time"
	"uuid"

	"github.com/jackc/pgx/v5"
	"github.com/samsraina/kizen/internal/adapters/repository/postgres"
	"github.com/samsraina/kizen/internal/adapters/repository/postgres/gen"
	domain "github.com/samsraina/kizen/internal/domain/task"
)

type Repository struct{ queries *gen.Queries }

func NewRepository(db gen.DBTX) *Repository { return &Repository{queries: gen.New(db)} }

func toDomain(row gen.Task) domain.Task {
	var deletedAt *time.Time
	if row.DeletedAt.Valid {
		deletedAt = &row.DeletedAt.Time
	}
	return domain.Task{
		DeletedAt: deletedAt,
		ID:        uuid.UUID(row.ID.Bytes),
		ProjectID: uuid.UUID(row.ProjectID.Bytes),
		Title:     row.Title,
		CreatedAt: row.CreatedAt,
		Status:    domain.Status(row.Status),
	}
}

func result(row gen.Task, err error) (domain.Task, error) {
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Task{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.Task{}, err
	}
	return toDomain(row), nil
}

func (r *Repository) Create(ctx context.Context, scope domain.Scope, value domain.Task) (domain.Task, error) {
	return result(r.queries.CreateTask(ctx, gen.CreateTaskParams{
		WorkspaceID: postgres.UUID(scope.WorkspaceID),
		OwnerID:     scope.OwnerID,
		ProjectID:   postgres.UUID(scope.ProjectID),
		Title:       value.Title,
		Status:      string(value.Status),
	}))
}

func (r *Repository) Get(ctx context.Context, scope domain.Scope, id uuid.UUID) (domain.Task, error) {
	return result(r.queries.GetTask(ctx, gen.GetTaskParams{
		WorkspaceID: postgres.UUID(scope.WorkspaceID),
		OwnerID:     scope.OwnerID,
		ProjectID:   postgres.UUID(scope.ProjectID),
		TaskID:      postgres.UUID(id),
	}))
}

func (r *Repository) List(ctx context.Context, scope domain.Scope, deleted bool) ([]domain.Task, error) {
	rows, err := r.queries.ListTasks(ctx, gen.ListTasksParams{
		Deleted:     deleted,
		WorkspaceID: postgres.UUID(scope.WorkspaceID),
		OwnerID:     scope.OwnerID,
		ProjectID:   postgres.UUID(scope.ProjectID),
	})
	if err != nil {
		return nil, err
	}
	// An empty result can also mean the parent is inaccessible.
	if len(rows) == 0 {
		_, err := r.queries.GetProject(ctx, gen.GetProjectParams{
			WorkspaceID: postgres.UUID(scope.WorkspaceID),
			OwnerID:     scope.OwnerID,
			ProjectID:   postgres.UUID(scope.ProjectID),
		})
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrNotFound
		}
		if err != nil {
			return nil, err
		}
	}
	values := make([]domain.Task, len(rows))
	for i, row := range rows {
		values[i] = toDomain(row)
	}
	return values, nil
}

func (r *Repository) SetStatus(ctx context.Context, scope domain.Scope, id uuid.UUID, status domain.Status) (domain.Task, error) {
	return result(r.queries.SetTaskStatus(ctx, gen.SetTaskStatusParams{
		WorkspaceID: postgres.UUID(scope.WorkspaceID),
		ProjectID:   postgres.UUID(scope.ProjectID),
		OwnerID:     scope.OwnerID,
		TaskID:      postgres.UUID(id),
		Status:      string(status),
	}))
}
func (r *Repository) Delete(ctx context.Context, scope domain.Scope, id uuid.UUID) error {
	count, err := r.queries.DeleteTask(ctx, gen.DeleteTaskParams{
		WorkspaceID: postgres.UUID(scope.WorkspaceID),
		ProjectID:   postgres.UUID(scope.ProjectID),
		OwnerID:     scope.OwnerID,
		TaskID:      postgres.UUID(id),
	})
	if err != nil {
		return err
	}
	if count == 0 {
		return domain.ErrNotFound
	}
	return nil
}
func (r *Repository) Restore(ctx context.Context, scope domain.Scope, id uuid.UUID) (domain.Task, error) {
	return result(r.queries.RestoreTask(ctx, gen.RestoreTaskParams{
		WorkspaceID: postgres.UUID(scope.WorkspaceID),
		ProjectID:   postgres.UUID(scope.ProjectID),
		OwnerID:     scope.OwnerID,
		TaskID:      postgres.UUID(id),
	}))
}
