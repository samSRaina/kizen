package task

import "errors"

var ErrNotFound = errors.New("task or parent not found")
var ErrInvalidTitle = errors.New("task title must be nonempty and contain no null characters")
var ErrInvalidStatus = errors.New("status must be backlog, inprogress, or done")
