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
	clean, err := validateName(name)
	if err != nil {
		return Project{}, err
	}
	if err = validateDescription(description); err != nil {
		return Project{}, err
	}
	return Project{WorkspaceID: workspaceID, Name: clean, Description: description}, nil
}

func validateName(name string) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" || strings.ContainsRune(name, 0) {
		return "", ErrInvalidName
	}
	return name, nil
}

func validateDescription(description *string) error {
	if description != nil && strings.ContainsRune(*description, 0) {
		return ErrInvalidDescription
	}
	return nil
}

func (in UpdateInput) Validated() (UpdateInput, error) {
	in.SetDescription = in.SetDescription || in.Description != nil
	if in.Name == nil && !in.SetDescription {
		return UpdateInput{}, ErrEmptyUpdate
	}
	if in.Name != nil {
		name, err := validateName(*in.Name)
		if err != nil {
			return UpdateInput{}, err
		}
		in.Name = &name
	}
	if err := validateDescription(in.Description); err != nil {
		return UpdateInput{}, err
	}
	return in, nil
}
