package project

import (
	"time"
	"uuid"
)

type Project struct {
	ID          uuid.UUID
	WorkspaceID uuid.UUID
	Name        string
	CreatedAt   time.Time
	ArchivedAt  *time.Time
}

// Scope identifies the verified owner and the parent resources in the URL.
type Scope struct {
	OwnerID     string
	WorkspaceID uuid.UUID
}
