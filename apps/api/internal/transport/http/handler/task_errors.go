package handler

import (
	"errors"

	"github.com/samsraina/kizen/internal/domain/stint"
	"github.com/samsraina/kizen/internal/domain/task"
)

// Only public domain errors may cross the HTTP boundary.
func TaskProblem(err error) (int, string) {
	switch {
	case errors.Is(err, errNoSession):
		return 401, "authentication required"
	case errors.Is(err, stint.ErrInvalid):
		return 400, stint.ErrInvalid.Error()
	case errors.Is(err, stint.ErrOverlap):
		return 409, stint.ErrOverlap.Error()
	case errors.Is(err, stint.ErrConflict):
		return 409, stint.ErrConflict.Error()
	case errors.Is(err, task.ErrNotFound), errors.Is(err, stint.ErrNotFound):
		return 404, "resource not found"
	case errors.Is(err, task.ErrConflict):
		return 409, "request conflicts with current state"
	case errors.Is(err, task.ErrInvalidLabels):
		return 400, "labels must be distinct and belong to the project"
	}
	for _, e := range []error{task.ErrInvalidTitle, task.ErrInvalidDescription, task.ErrInvalidPriority, task.ErrInvalidStatus, task.ErrInvalidDate, task.ErrInvalidDateRange, task.ErrEmptyEdit, task.ErrInvalidMove, task.ErrLabel, errMissingBody} {
		if errors.Is(err, e) {
			return 400, e.Error()
		}
	}
	return 500, "internal server error"
}

var errMissingBody = errors.New("required request fields missing")
var errNoSession = errors.New("authentication required")
