package billing

import (
	"time"
	"uuid"

	"github.com/samsraina/kizen/internal/domain/calendar"
)

// HourlyRate applies at workspace level unless a project override is present.
type HourlyRate struct {
	WorkspaceID   uuid.UUID
	ProjectID     *uuid.UUID
	EffectiveFrom calendar.Date
	Amount        Money
}

// FixedFeeRevision retains the agreed project price as of a dated change.
type FixedFeeRevision struct {
	ID          uuid.UUID
	ProjectID   uuid.UUID
	AgreedAt    time.Time
	Price       Money
	Description string
}

type PartySnapshot struct {
	Name    string
	Address string
	Email   string
}

type InvoiceStatus string

const (
	Draft  InvoiceStatus = "draft"
	Issued InvoiceStatus = "issued"
)

type Invoice struct {
	ID          uuid.UUID
	WorkspaceID uuid.UUID
	Number      string
	Status      InvoiceStatus
	Issuer      PartySnapshot
	Recipient   PartySnapshot
	CreatedAt   time.Time
	IssuedAt    *time.Time
	Lines       []InvoiceLine
	Total       Money
}

// InvoiceLine captures the agreed price or the rate and allocations used at issue.
type InvoiceLine struct {
	ProjectID          uuid.UUID
	ProjectName        string
	Description        string
	FixedFeeRevisionID *uuid.UUID
	AllocationIDs      []uuid.UUID
	BilledDuration     time.Duration
	HourlyRate         *Money
	Amount             Money
}
