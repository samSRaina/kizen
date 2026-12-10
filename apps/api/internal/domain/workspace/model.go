package workspace

import (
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
