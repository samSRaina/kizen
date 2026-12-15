package task

import (
	"cmp"
	"slices"
	"strings"
	"time"
	"uuid"

	"github.com/samsraina/kizen/internal/domain/calendar"
)

type Task struct {
	ID          uuid.UUID
	Title       string
	Description string
	Status      Status
	Priority    *Priority
	ProjectID   uuid.UUID
	StartDate   *calendar.Date
	TargetDate  *calendar.Date
	Position    int64
	LabelIDs    []uuid.UUID
	CreatedAt   time.Time
	DeletedAt   *time.Time
}

func New(projectID uuid.UUID, in CreateInput) (Task, error) {
	title := strings.TrimSpace(in.Title)
	if title == "" || strings.ContainsRune(title, 0) {
		return Task{}, ErrInvalidTitle
	}
	status := cmp.Or(in.Status, Backlog)
	if !status.Valid() {
		return Task{}, ErrInvalidStatus
	}
	value := Task{
		ProjectID: projectID,
		Title:     title,
		Status:    status,
		LabelIDs:  slices.Clone(in.LabelIDs),
	}
	if in.Description != nil {
		value.Description = *in.Description
		if strings.ContainsRune(value.Description, 0) {
			return Task{}, ErrInvalidDescription
		}
	}
	if in.Priority != nil {
		if !in.Priority.Valid() {
			return Task{}, ErrInvalidPriority
		}
		value.Priority = new(*in.Priority)
	}
	start, err := calendarTime(in.StartDate)
	if err != nil {
		return Task{}, err
	}
	target, err := calendarTime(in.TargetDate)
	if err != nil {
		return Task{}, err
	}
	if in.StartDate != nil && in.TargetDate != nil && target.Before(start) {
		return Task{}, ErrInvalidDateRange
	}
	if in.StartDate != nil {
		value.StartDate = new(*in.StartDate)
	}
	if in.TargetDate != nil {
		value.TargetDate = new(*in.TargetDate)
	}
	seen := make(map[uuid.UUID]struct{}, len(in.LabelIDs))
	for _, id := range in.LabelIDs {
		if id == (uuid.UUID{}) {
			return Task{}, ErrInvalidLabels
		}
		if _, exists := seen[id]; exists {
			return Task{}, ErrInvalidLabels
		}
		seen[id] = struct{}{}
	}
	return value, nil
}

// calendarTime converts a supplied date for validation and comparison.
func calendarTime(date *calendar.Date) (time.Time, error) {
	if date == nil {
		return time.Time{}, nil
	}
	value := time.Date(date.Year, date.Month, date.Day, 0, 0, 0, 0, time.UTC)
	if date.Year < 1 || date.Year > 9999 || value.Year() != date.Year || value.Month() != date.Month || value.Day() != date.Day {
		return time.Time{}, ErrInvalidDate
	}
	return value, nil
}

func (c Change[T]) or(current T) T {
	if c.Set {
		return c.Value
	}
	return current
}

// Edit validates the merged dates together and preserves board and lifecycle fields.
func (t Task) Edit(in UpdateDetailsInput) (Task, error) {
	if !in.Title.Set && !in.Description.Set && !in.Priority.Set && !in.StartDate.Set && !in.TargetDate.Set && !in.LabelIDs.Set {
		return Task{}, ErrEmptyEdit
	}
	v, err := New(t.ProjectID, CreateInput{Title: in.Title.or(t.Title), Description: new(in.Description.or(t.Description)), Status: t.Status, Priority: in.Priority.or(t.Priority), StartDate: in.StartDate.or(t.StartDate), TargetDate: in.TargetDate.or(t.TargetDate), LabelIDs: in.LabelIDs.or(t.LabelIDs)})
	if err != nil {
		return Task{}, err
	}
	v.ID, v.CreatedAt, v.Position, v.DeletedAt = t.ID, t.CreatedAt, t.Position, t.DeletedAt
	return v, nil
}

func (t Task) Remove(at time.Time) Task {
	if t.DeletedAt == nil {
		if t.Status == InProgress {
			t.Status = ToDo
		}
		t.DeletedAt = &at
	}
	return t
}
func (t Task) Restore() Task { t.DeletedAt = nil; return t }
