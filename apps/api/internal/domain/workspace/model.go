package workspace

import "time"

type Workspace struct {
	ID          string
	OwnerID     string
	Name        string
	Description *string
	HourlyRate  int32
	CreatedAt   time.Time
	UpdatedAt   time.Time
}
