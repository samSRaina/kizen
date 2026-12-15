package task

import (
	"testing"
	"time"
	"uuid"

	"github.com/samsraina/kizen/internal/domain/calendar"
)

func TestTaskLifecycle(t *testing.T) {
	for _, status := range []Status{Backlog, ToDo, InProgress, Canceled, Done} {
		v, err := New(uuid.UUID{}, CreateInput{Title: " test ", Priority: new(High), Status: status})
		if err != nil || v.Status != status || v.Title != "test" {
			t.Fatal(v, err)
		}
		edited, err := v.Edit(UpdateDetailsInput{Priority: Change[*Priority]{Set: true}})
		if err != nil || edited.Priority != nil || edited.Status != status || edited.Title != "test" || v.Priority == nil {
			t.Fatal(edited, err)
		}
		at := time.Now()
		deleted := edited.Remove(at).Remove(at.Add(time.Hour))
		if !deleted.DeletedAt.Equal(at) {
			t.Fatal("delete changed timestamp")
		}
		restored := deleted.Restore()
		want := status
		if want == InProgress {
			want = ToDo
		}
		if restored.Status != want || restored.DeletedAt != nil {
			t.Fatal(restored)
		}
	}
}

func TestMergedDates(t *testing.T) {
	v, err := New(uuid.UUID{}, CreateInput{Title: "x", StartDate: &calendar.Date{Year: 2026, Month: 1, Day: 2}})
	if err != nil || v.Status != Backlog {
		t.Fatal(v, err)
	}
	_, err = v.Edit(UpdateDetailsInput{TargetDate: Change[*calendar.Date]{true, &calendar.Date{Year: 2026, Month: 1, Day: 1}}})
	if err != ErrInvalidDateRange {
		t.Fatal(err)
	}
}
