package project

import (
	"context"
	"errors"
	"uuid"

	"github.com/jackc/pgx/v5"
	"github.com/samsraina/kizen/internal/adapters/repository/postgres"
	"github.com/samsraina/kizen/internal/adapters/repository/postgres/gen"
	domain "github.com/samsraina/kizen/internal/domain/project"
)

type Repository struct{ queries *gen.Queries }

func NewRepository(db gen.DBTX) *Repository { return &Repository{queries: gen.New(db)} }

func toDomain(row gen.Project) domain.Project {
	return domain.Project{
		ID:          uuid.UUID(row.ID.Bytes),
		WorkspaceID: uuid.UUID(row.WorkspaceID.Bytes),
		Name:        row.Name,
		CreatedAt:   row.CreatedAt,
	}
}

func result(row gen.Project, err error) (domain.Project, error) {
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Project{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.Project{}, err
	}
	return toDomain(row), nil
}

func (r *Repository) Create(ctx context.Context, scope domain.Scope, value domain.Project) (domain.Project, error) {
	return result(r.queries.CreateProject(ctx, gen.CreateProjectParams{
		WorkspaceID: postgres.UUID(scope.WorkspaceID),
		OwnerID:     scope.OwnerID,
		Name:        value.Name,
	}))
}

func (r *Repository) Get(ctx context.Context, scope domain.Scope, id uuid.UUID) (domain.Project, error) {
	return result(r.queries.GetProject(ctx, gen.GetProjectParams{
		WorkspaceID: postgres.UUID(scope.WorkspaceID),
		OwnerID:     scope.OwnerID,
		ProjectID:   postgres.UUID(id),
	}))
}

func (r *Repository) List(ctx context.Context, scope domain.Scope) ([]domain.Project, error) {
	rows, err := r.queries.ListProjects(ctx, gen.ListProjectsParams{
		WorkspaceID: postgres.UUID(scope.WorkspaceID),
		OwnerID:     scope.OwnerID,
	})
	if err != nil {
		return nil, err
	}
	// An empty result can also mean the parent is inaccessible.
	if len(rows) == 0 {
		_, err := r.queries.GetWorkspaceByOwner(ctx, gen.GetWorkspaceByOwnerParams{
			ID:      postgres.UUID(scope.WorkspaceID),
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
		values[i] = toDomain(row)
	}
	return values, nil
}
