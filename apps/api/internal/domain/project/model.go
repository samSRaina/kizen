package project

import (
	"strings"
	"time"
	"uuid"
)

type Project struct {
	ID          uuid.UUID
	WorkspaceID uuid.UUID
	Name        string
	Description *string
	CreatedAt   time.Time
	ArchivedAt  *time.Time
}

// Scope identifies the verified owner and the parent resources in the URL.
type Scope struct {
	OwnerID     string
	WorkspaceID uuid.UUID
}

// Label is shared by tasks in its project.
type Label struct {
	ID        uuid.UUID
	ProjectID uuid.UUID
	Name      string
}

func New(workspaceID uuid.UUID, name string, description *string) (Project, error) {
	name = strings.TrimSpace(name)
	if name == "" || strings.ContainsRune(name, 0) {
		return Project{}, ErrInvalidName
	}
	if description != nil && strings.ContainsRune(*description, 0) {
		return Project{}, ErrInvalidDescription
	}
	return Project{WorkspaceID: workspaceID, Name: name, Description: description}, nil
}
