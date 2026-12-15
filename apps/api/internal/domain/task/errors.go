package task

import "errors"

var ErrNotFound = errors.New("task or parent not found")
var ErrInvalidTitle = errors.New("task title must be nonempty and contain no null characters")
var ErrInvalidStatus = errors.New("status must be backlog, todo, inprogress, canceled, or done")

var ErrInvalidDescription = errors.New("task description must contain no null characters")
var ErrInvalidPriority = errors.New("priority must be low, medium, high, or critical")
var ErrInvalidDate = errors.New("task dates must be valid calendar dates")
var ErrInvalidDateRange = errors.New("target date must be on or after the start date")
var ErrInvalidLabels = errors.New("label IDs must be nonzero and unique")
var ErrEmptyEdit = errors.New("provide at least one editable field")
var ErrConflict = errors.New("board has changed or project is archived")
var ErrInvalidMove = errors.New("invalid board move")
var ErrLabel = errors.New("invalid project label")
