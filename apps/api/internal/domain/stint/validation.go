package stint

import (
	"errors"
	"strings"
	"time"
	"uuid"
)

var (
	ErrInvalid  = errors.New("invalid stint input")
	ErrNotFound = errors.New("stint or parent not found")
	ErrConflict = errors.New("archived parent, running entry or stale revision")
	ErrOverlap  = errors.New("time overlaps another stint")
)

// PostgreSQL stores timestamps with microsecond precision.
func (i Interval) Validated() (Interval, error) {
	i.Start = i.Start.UTC().Truncate(time.Microsecond)
	i.End = i.End.UTC().Truncate(time.Microsecond)
	if i.Start.IsZero() || i.End.IsZero() || !i.End.After(i.Start) {
		return Interval{}, ErrInvalid
	}
	return i, nil
}

func (in Filter) Validated() (Filter, error) {
	period, err := in.Interval.Validated()
	in.Interval = period
	return in, err
}

func invalidText(s *string) bool { return s != nil && strings.ContainsRune(*s, 0) }

func (in ManualInput) Validated(now time.Time) (ManualInput, error) {
	period, err := in.Interval.Validated()
	if err != nil || period.End.After(now) || invalidText(in.Description) || (in.TaskID != nil && *in.TaskID == (uuid.UUID{})) {
		return ManualInput{}, ErrInvalid
	}
	in.Interval = period
	return in, nil
}

func (in StartInput) Validated() (StartInput, error) {
	if in.ExpectedRevision < 0 || invalidText(in.Description) {
		return StartInput{}, ErrInvalid
	}
	return in, nil
}

func (in RevisionInput) Validated(now time.Time) (RevisionInput, error) {
	in.Reason = strings.TrimSpace(in.Reason)
	if in.ExpectedRevision < 0 || in.Reason == "" || invalidText(&in.Reason) || in.End.After(now) {
		return RevisionInput{}, ErrInvalid
	}
	// A timer can expire at its first heartbeat, producing a zero-length entry.
	if in.Excluded && !in.Start.IsZero() && in.Start.Equal(in.End) {
		return in, nil
	}
	period, err := in.Interval.Validated()
	in.Interval = period
	return in, err
}
