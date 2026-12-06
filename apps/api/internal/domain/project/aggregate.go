package project

import (
	"strings"
	"uuid"
)

func New(workspaceID uuid.UUID, name string) (Project, error) {
	name = strings.TrimSpace(name)
	if name == "" || strings.ContainsRune(name, 0) {
		return Project{}, ErrInvalidName
	}
	return Project{WorkspaceID: workspaceID, Name: name}, nil
}
