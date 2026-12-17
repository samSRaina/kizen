package project

import "errors"

var ErrNotFound = errors.New("project or parent not found")
var ErrInvalidName = errors.New("project name must be nonempty and contain no null characters")
var ErrInvalidDescription = errors.New("project description cannot contain null characters")
var ErrStintConflict = errors.New("active stint confirmation required or stale")
var ErrArchived = errors.New("restore the archived workspace or project before making changes")
var ErrEmptyUpdate = errors.New("provide a name or description")
