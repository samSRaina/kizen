package postgres

import (
	"context"
	"errors"
	"time"
	"uuid"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/samsraina/kizen/internal/adapters/repository/postgres/gen"
	domain "github.com/samsraina/kizen/internal/domain/project"
)

type Repository struct {
	queries *gen.Queries
}

func NewRepository(db gen.DBTX) *Repository {
	return &Repository{queries: gen.New(db)}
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
		return domain.Project{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.Project{}, err
	}
	return projectToDomain(res), nil
}

func (r *Repository) List(ctx context.Context, scope domain.Scope) ([]domain.Project, error) {
	workspaceID := pgtype.UUID{Bytes: [16]byte(scope.WorkspaceID), Valid: true}
	rows, err := r.queries.ListProjects(ctx, gen.ListProjectsParams{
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

func (r *Repository) Archive(ctx context.Context, scope domain.Scope, projectID uuid.UUID, _ *uuid.UUID) error {
	count, err := r.queries.ArchiveProject(ctx, gen.ArchiveProjectParams{
		WorkspaceID: pgtype.UUID{Bytes: [16]byte(scope.WorkspaceID), Valid: true},
		OwnerID:     scope.OwnerID,
		ProjectID:   pgtype.UUID{Bytes: [16]byte(projectID), Valid: true},
	})
	if err != nil {
		return err
	}
	if count == 0 {
		return domain.ErrNotFound
	}
	return nil
}

// Deferred until GetProject is enabled.
//
// func (r *Repository) Get(ctx context.Context, scope domain.Scope, id uuid.UUID) (domain.Project, error) {
// 	row, err := r.queries.GetProject(ctx, gen.GetProjectParams{
// 		WorkspaceID: pgtype.UUID{Bytes: [16]byte(scope.WorkspaceID), Valid: true},
// 		OwnerID:     scope.OwnerID,
// 		ProjectID:   pgtype.UUID{Bytes: [16]byte(id), Valid: true},
// 	})
// 	if errors.Is(err, pgx.ErrNoRows) {
// 		return domain.Project{}, domain.ErrNotFound
// 	}
// 	if err != nil {
// 		return domain.Project{}, err
// 	}
// 	return projectToDomain(row), nil
// }
