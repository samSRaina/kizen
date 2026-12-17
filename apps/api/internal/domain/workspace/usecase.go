package workspace

import (
	"context"
	"uuid"
)

type CreateInput struct {
	Name        string
	Description *string
	HourlyRate  int32
}

type UpdateInput struct {
	Name        *string
	Description *string
	// because description is nullable we use a boolean prop SetDescription
	// to distinguish between Preserve, Clear or Update the Description.
	SetDescription bool
	HourlyRate     *int32
}

type UseCases interface {
	Create(ctx context.Context, ownerID string, input CreateInput) (Workspace, error)
	List(ctx context.Context, ownerID string, archived bool) ([]Workspace, error)
	Get(ctx context.Context, ownerID string, workspaceID uuid.UUID) (Workspace, error)
	Update(ctx context.Context, ownerID string, workspaceID uuid.UUID, input UpdateInput) (Workspace, error)
	// SetBillingDetails(ctx context.Context, ownerID string, workspaceID uuid.UUID, client Client, currency string) (Workspace, error)
	Archive(ctx context.Context, ownerID string, workspaceID uuid.UUID, confirmedStintID *uuid.UUID) error
	Restore(ctx context.Context, ownerID string, workspaceID uuid.UUID) error
}
