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
	domain "github.com/samsraina/kizen/internal/domain/project"
)

type Repository struct {
	queries *gen.Queries
	tasks   *TaskRepository
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{queries: gen.New(db), tasks: NewTaskRepository(db)}
}

func projectToDomain(row gen.Project) domain.Project {
	var archivedAt *time.Time
	if row.ArchivedAt.Valid {
		t := row.ArchivedAt.Time
		archivedAt = &t
	}
	return domain.Project{
		ID:          uuid.UUID(row.ID.Bytes),
		WorkspaceID: uuid.UUID(row.WorkspaceID.Bytes),
		Name:        row.Name,
		Description: row.Description,
		CreatedAt:   row.CreatedAt,
		ArchivedAt:  archivedAt,
	}
}

func (r *Repository) Create(ctx context.Context, scope domain.Scope, val domain.Project) (domain.Project, error) {
	res, err := r.queries.CreateProject(ctx, gen.CreateProjectParams{
		Name:        val.Name,
		Description: val.Description,
		WorkspaceID: pgtype.UUID{Bytes: [16]byte(scope.WorkspaceID), Valid: true},
		OwnerID:     scope.OwnerID,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		_, err = r.queries.GetWorkspaceByOwner(ctx, gen.GetWorkspaceByOwnerParams{OwnerID: scope.OwnerID, ID: uid(scope.WorkspaceID)})
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.Project{}, domain.ErrNotFound
		}
		if err != nil {
			return domain.Project{}, err
		}
		return domain.Project{}, domain.ErrArchived
	}
	if err != nil {
		return domain.Project{}, err
	}
	return projectToDomain(res), nil
}

func (r *Repository) List(ctx context.Context, scope domain.Scope, archived bool) ([]domain.Project, error) {
	workspaceID := pgtype.UUID{Bytes: [16]byte(scope.WorkspaceID), Valid: true}
	rows, err := r.queries.ListProjects(ctx, gen.ListProjectsParams{Archived: archived,
		WorkspaceID: workspaceID,
		OwnerID:     scope.OwnerID,
	})
	if err != nil {
		return nil, err
	}
	// An empty result can also mean the workspace is inaccessible or missing.
	if len(rows) == 0 {
		_, err := r.queries.GetWorkspaceByOwner(ctx, gen.GetWorkspaceByOwnerParams{
			ID:      workspaceID,
			OwnerID: scope.OwnerID,
		})
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrNotFound
		}
		if err != nil {
			return nil, err
		}
	}
	values := make([]domain.Project, len(rows))
	for i, row := range rows {
		values[i] = projectToDomain(row)
	}
	return values, nil
}

func (r *Repository) Archive(ctx context.Context, scope domain.Scope, projectID uuid.UUID, confirmed *uuid.UUID) error {
	return r.tasks.board(ctx, scope.OwnerID, func(b *boardTx) error {
		archived, err := b.TaskParent(ctx, gen.TaskParentParams{WorkspaceID: uid(scope.WorkspaceID), OwnerID: scope.OwnerID, ProjectID: uid(projectID)})
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.ErrNotFound
		}
		if archived.WorkspaceArchivedAt.Valid {
			return domain.ErrArchived
		}
		if err != nil || archived.ArchivedAt.Valid {
			return err
		}
		var containsActive bool
		if b.active.ID.Valid {
			parent, err := b.StintProject(ctx, gen.StintProjectParams{OwnerID: scope.OwnerID, ID: b.active.TaskID})
			if err != nil {
				return err
			}
			containsActive = parent == uid(projectID)
		}
		if containsActive {
			if confirmed == nil || uid(*confirmed) != b.active.ID {
				return domain.ErrStintConflict
			}
			if err = b.stop(ctx, b.now); err != nil {
				return err
			}
		} else if confirmed != nil {
			return domain.ErrStintConflict
		}
		count, err := b.ArchiveProject(ctx, gen.ArchiveProjectParams{WorkspaceID: uid(scope.WorkspaceID), OwnerID: scope.OwnerID, ProjectID: uid(projectID)})
		if err != nil {
			return err
		}
		if count == 0 {
			return domain.ErrNotFound
		}
		return b.BumpBoard(ctx, scope.OwnerID)
	})
}

func (r *Repository) Get(ctx context.Context, scope domain.Scope, id uuid.UUID) (domain.Project, error) {
	row, err := r.queries.GetProject(ctx, gen.GetProjectParams{
		WorkspaceID: pgtype.UUID{Bytes: [16]byte(scope.WorkspaceID), Valid: true},
		OwnerID:     scope.OwnerID,
		ProjectID:   pgtype.UUID{Bytes: [16]byte(id), Valid: true},
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Project{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.Project{}, err
	}
	return projectToDomain(row), nil
}

func (r *Repository) Update(ctx context.Context, scope domain.Scope, id uuid.UUID, in domain.UpdateInput) (domain.Project, error) {
	row, err := r.queries.UpdateProject(ctx, gen.UpdateProjectParams{
		WorkspaceID: uid(scope.WorkspaceID), OwnerID: scope.OwnerID, ProjectID: uid(id),
		Name: in.Name, SetDescription: in.SetDescription, Description: in.Description,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		// The scoped update skips archived projects as well as inaccessible IDs.
		if _, err = r.Get(ctx, scope, id); err != nil {
			return domain.Project{}, err
		}
		return domain.Project{}, domain.ErrArchived
	}
	if err != nil {
		return domain.Project{}, err
	}
	return projectToDomain(row), nil
}

func (r *Repository) Restore(ctx context.Context, scope domain.Scope, id uuid.UUID) error {
	return r.tasks.board(ctx, scope.OwnerID, func(b *boardTx) error {
		parent, err := b.TaskParent(ctx, gen.TaskParentParams{WorkspaceID: uid(scope.WorkspaceID), OwnerID: scope.OwnerID, ProjectID: uid(id)})
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.ErrNotFound
		}
		if err != nil {
			return err
		}
		if parent.WorkspaceArchivedAt.Valid {
			return domain.ErrArchived
		}
		if !parent.ArchivedAt.Valid {
			return nil
		}
		n, err := b.RestoreProject(ctx, gen.RestoreProjectParams{WorkspaceID: uid(scope.WorkspaceID), OwnerID: scope.OwnerID, ProjectID: uid(id)})
		if err != nil {
			return err
		}
		if n == 0 {
			return domain.ErrNotFound
		}
		return b.BumpBoard(ctx, scope.OwnerID)
	})
}
