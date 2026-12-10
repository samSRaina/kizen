package postgres

import (
	"context"
	"errors"
	"uuid"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/samsraina/kizen/internal/adapters/repository/postgres/gen"
	"github.com/samsraina/kizen/internal/domain/workspace"
)

type WorkspaceRepository struct {
	queries *gen.Queries
}

func NewWorkspaceRepository(db gen.DBTX) *WorkspaceRepository {
	return &WorkspaceRepository{queries: gen.New(db)}
}

func (r *WorkspaceRepository) Create(ctx context.Context, ws workspace.Workspace) (workspace.Workspace, error) {
	row, err := r.queries.CreateWorkspace(ctx, gen.CreateWorkspaceParams{
		OwnerID:           ws.OwnerID,
		Name:              ws.Name,
		Description:       ws.Description,
		DefaultHourlyRate: ws.HourlyRate,
	})
	if err != nil {
		return workspace.Workspace{}, err
	}
	return workspaceToDomain(row), nil
}

func (r *WorkspaceRepository) ListByOwner(ctx context.Context, ownerID string) ([]workspace.Workspace, error) {
	rows, err := r.queries.ListWorkspacesByOwner(ctx, ownerID)
	if err != nil {
		return nil, err
	}
	result := make([]workspace.Workspace, len(rows))
	for i, row := range rows {
		result[i] = workspaceToDomain(row)
	}
	return result, nil
}

func (r *WorkspaceRepository) GetByOwner(ctx context.Context, ownerID string, id uuid.UUID) (workspace.Workspace, error) {
	row, err := r.queries.GetWorkspaceByOwner(ctx, gen.GetWorkspaceByOwnerParams{
		ID:      pgtype.UUID{Bytes: [16]byte(id), Valid: true},
		OwnerID: ownerID,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return workspace.Workspace{}, workspace.ErrNotFound
	}
	if err != nil {
		return workspace.Workspace{}, err
	}
	return workspaceToDomain(row), nil
}

func workspaceToDomain(row gen.Workspace) workspace.Workspace {
	return workspace.Workspace{
		ID:          uuid.UUID(row.ID.Bytes),
		OwnerID:     row.OwnerID,
		Name:        row.Name,
		Description: row.Description,
		HourlyRate:  row.DefaultHourlyRate,
		CreatedAt:   row.CreatedAt,
		UpdatedAt:   row.UpdatedAt,
	}
}
