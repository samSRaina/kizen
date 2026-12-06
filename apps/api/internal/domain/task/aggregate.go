package task

import (
	"strings"
	"uuid"
)

func New(projectID uuid.UUID, title string) (Task, error) {
	title = strings.TrimSpace(title)
	if title == "" || strings.ContainsRune(title, 0) {
		return Task{}, ErrInvalidTitle
	}
	return Task{ProjectID: projectID, Title: title, Status: Backlog}, nil
}
