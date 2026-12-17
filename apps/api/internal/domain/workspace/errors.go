package workspace

import "errors"

var ErrNotFound = errors.New("workspace not found")

type ValidationError string

func (e ValidationError) Error() string { return string(e) }

var ErrArchived = errors.New("restore the workspace before editing it")
var ErrStintConflict = errors.New("active stint confirmation required or stale")
