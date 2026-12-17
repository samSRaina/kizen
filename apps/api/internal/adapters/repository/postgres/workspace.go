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
	"github.com/samsraina/kizen/internal/domain/workspace"
)

type WorkspaceRepository struct {
	queries *gen.Queries
	tasks   *TaskRepository
}

func NewWorkspaceRepository(db *pgxpool.Pool) *WorkspaceRepository {
	return &WorkspaceRepository{queries: gen.New(db), tasks: NewTaskRepository(db)}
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

func (r *WorkspaceRepository) ListByOwner(ctx context.Context, ownerID string, archived bool) ([]workspace.Workspace, error) {
	rows, err := r.queries.ListWorkspacesByOwner(ctx, gen.ListWorkspacesByOwnerParams{OwnerID: ownerID, Archived: archived})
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
	var archived *time.Time
	if row.ArchivedAt.Valid {
		archived = &row.ArchivedAt.Time
	}
	return workspace.Workspace{
		ID:          uuid.UUID(row.ID.Bytes),
		OwnerID:     row.OwnerID,
		Name:        row.Name,
		Description: row.Description,
		HourlyRate:  row.DefaultHourlyRate,
		CreatedAt:   row.CreatedAt,
		UpdatedAt:   row.UpdatedAt,
		ArchivedAt:  archived,
	}
}

func (r *WorkspaceRepository) Update(ctx context.Context, owner string, id uuid.UUID, in workspace.UpdateInput) (workspace.Workspace, error) {
	row, err := r.queries.UpdateWorkspace(ctx, gen.UpdateWorkspaceParams{
		ID: uid(id), OwnerID: owner,
		Name: in.Name, Description: in.Description,
		SetDescription: in.SetDescription, HourlyRate: in.HourlyRate,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		if _, err = r.GetByOwner(ctx, owner, id); err != nil {
			return workspace.Workspace{}, err
		}
		return workspace.Workspace{}, workspace.ErrArchived
	}
	if err != nil {
		return workspace.Workspace{}, err
	}
	return workspaceToDomain(row), nil
}

func (r *WorkspaceRepository) Archive(ctx context.Context, owner string, id uuid.UUID, confirmed *uuid.UUID) error {
	return r.setArchived(ctx, owner, id, true, confirmed)
}

func (r *WorkspaceRepository) Restore(ctx context.Context, owner string, id uuid.UUID) error {
	return r.setArchived(ctx, owner, id, false, nil)
}

func (r *WorkspaceRepository) setArchived(ctx context.Context, owner string, id uuid.UUID, archive bool, confirmed *uuid.UUID) error {
	return r.tasks.board(ctx, owner, func(b *boardTx) error {
		row, err := b.GetWorkspaceByOwner(ctx, gen.GetWorkspaceByOwnerParams{OwnerID: owner, ID: uid(id)})
		if errors.Is(err, pgx.ErrNoRows) {
			return workspace.ErrNotFound
		}
		if err != nil || row.ArchivedAt.Valid == archive {
			return err
		}
		if archive {
			contains := false
			if b.active.ID.Valid {
				contains, err = b.WorkspaceContainsProject(ctx, gen.WorkspaceContainsProjectParams{OwnerID: owner, WorkspaceID: uid(id), ProjectID: b.active.ProjectID})
				if err != nil {
					return err
				}
			}
			if contains {
				if confirmed == nil || uid(*confirmed) != b.active.ID {
					return workspace.ErrStintConflict
				}
				if err = b.stop(ctx, b.now); err != nil {
					return err
				}
			} else if confirmed != nil {
				return workspace.ErrStintConflict
			}
		}
		if err = b.SetWorkspaceArchive(ctx, gen.SetWorkspaceArchiveParams{OwnerID: owner, ID: uid(id), Archived: archive, AtTime: b.now}); err != nil {
			return err
		}
		return b.BumpBoard(ctx, owner)
	})
}
