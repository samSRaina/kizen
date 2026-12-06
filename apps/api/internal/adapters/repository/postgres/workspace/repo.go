package workspace

import (
	"context"
	"errors"
	"uuid"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/samsraina/kizen/internal/adapters/repository/postgres/gen"
	domain "github.com/samsraina/kizen/internal/domain/workspace"
)

type Repository struct {
	queries *gen.Queries
}

func NewRepository(db gen.DBTX) *Repository {
	return &Repository{queries: gen.New(db)}
}

func (r *Repository) Create(ctx context.Context, ws domain.Workspace) (domain.Workspace, error) {
	row, err := r.queries.CreateWorkspace(ctx, gen.CreateWorkspaceParams{
		OwnerID:           ws.OwnerID,
		Name:              ws.Name,
		Description:       ws.Description,
		DefaultHourlyRate: ws.HourlyRate,
	})
	if err != nil {
		return domain.Workspace{}, err
	}
	return toDomain(row), nil
}

func (r *Repository) ListByOwner(ctx context.Context, ownerID string) ([]domain.Workspace, error) {
	rows, err := r.queries.ListWorkspacesByOwner(ctx, ownerID)
	if err != nil {
		return nil, err
	}
	result := make([]domain.Workspace, len(rows))
	for i, row := range rows {
		result[i] = toDomain(row)
	}
	return result, nil
}

func (r *Repository) GetByOwner(ctx context.Context, ownerID string, id uuid.UUID) (domain.Workspace, error) {
	row, err := r.queries.GetWorkspaceByOwner(ctx, gen.GetWorkspaceByOwnerParams{
		ID:      pgtype.UUID{Bytes: [16]byte(id), Valid: true},
		OwnerID: ownerID,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Workspace{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.Workspace{}, err
	}
	return toDomain(row), nil
}

func toDomain(row gen.Workspace) domain.Workspace {
	return domain.Workspace{
		ID:          uuid.UUID(row.ID.Bytes).String(),
		OwnerID:     row.OwnerID,
		Name:        row.Name,
		Description: row.Description,
		HourlyRate:  row.DefaultHourlyRate,
		CreatedAt:   row.CreatedAt,
		UpdatedAt:   row.UpdatedAt,
	}
}
