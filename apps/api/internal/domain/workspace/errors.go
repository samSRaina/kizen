package workspace

import "errors"

var ErrNotFound = errors.New("workspace not found")

type ValidationError string

func (e ValidationError) Error() string { return string(e) }
