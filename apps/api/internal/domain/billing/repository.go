package billing

import (
	"context"
	"time"
	"uuid"

	"github.com/samsraina/kizen/internal/domain/project"
	"github.com/samsraina/kizen/internal/domain/stint"
)

type PricingRepository interface {
	RecordRate(ctx context.Context, scope project.Scope, rate HourlyRate) error
	ListRates(ctx context.Context, scope project.Scope, projectID *uuid.UUID) ([]HourlyRate, error)
	RecordFixedFee(ctx context.Context, scope project.Scope, revision FixedFeeRevision) error
	FixedFeeHistory(ctx context.Context, scope project.Scope, projectID uuid.UUID) ([]FixedFeeRevision, error)
}

// DraftCharges identifies the sources to price and reserve. Monetary amounts
// and invoice snapshots are derived from eligible records in the scoped workspace.
type DraftCharges struct {
	AllocationIDs       []uuid.UUID
	FixedFeeRevisionIDs []uuid.UUID
}

// Saving a draft reserves charges atomically, including releasing removed lines
// on replacement. A fixed fee is reserved per agreement across its revisions.
// Discard releases reservations. Issue freezes all snapshots and the unique
// number together; repeating Issue returns the same issued invoice.
type InvoiceRepository interface {
	CreateDraft(ctx context.Context, scope project.Scope, charges DraftCharges) (Invoice, error)
	ReplaceDraft(ctx context.Context, scope project.Scope, invoiceID uuid.UUID, charges DraftCharges) (Invoice, error)
	DiscardDraft(ctx context.Context, scope project.Scope, invoiceID uuid.UUID) error
	Issue(ctx context.Context, scope project.Scope, invoiceID uuid.UUID) (Invoice, error)
	GetInvoice(ctx context.Context, scope project.Scope, invoiceID uuid.UUID) (Invoice, error)
	ListInvoices(ctx context.Context, scope project.Scope) ([]Invoice, error)
}

// ReportFilter narrows an owner's period to the supplied ancestry.
// UniqueElapsed counts the union of intervals within this selection.
type ReportFilter struct {
	Period                         stint.Interval
	WorkspaceID, ProjectID, TaskID *uuid.UUID
}

type ReportTotals struct {
	RecordedEffort, UniqueElapsed, Allocated, UnallocatedOverlap time.Duration
	InvoicedByCurrency                                           []Money
}

type ReportRepository interface {
	Totals(ctx context.Context, ownerID string, filter ReportFilter) (ReportTotals, error)
}
