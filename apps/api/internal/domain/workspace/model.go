package workspace

import (
	"strings"
	"time"
	"uuid"
)

type Workspace struct {
	ID              uuid.UUID
	OwnerID         string
	Name            string
	Description     *string
	HourlyRate      int32
	CreatedAt       time.Time
	UpdatedAt       time.Time
	BillingClient   *Client
	BillingCurrency string
	ArchivedAt      *time.Time
}

// Client describes the payer for this workspace. Contact details grant no access.
type Client struct {
	Name           string
	BillingContact string
	BillingEmail   string
	BillingAddress string
}

// New constructs a workspace for persistence. PostgreSQL assigns its ID and timestamps.
func New(ownerID, name string, description *string, hourlyRate int32) (Workspace, error) {
	if ownerID == "" {
		return Workspace{}, ValidationError("workspace owner is required")
	}
	name = strings.TrimSpace(name)
	if name == "" || hourlyRate < 0 {
		return Workspace{}, ValidationError("name and a non-negative default_hourly_rate are required")
	}
	if strings.ContainsRune(name, 0) || (description != nil && strings.ContainsRune(*description, 0)) {
		return Workspace{}, ValidationError("workspace text cannot contain null characters")
	}
	return Workspace{OwnerID: ownerID, Name: name, Description: description, HourlyRate: hourlyRate}, nil
}
