package stint

import "time"

// Interval is a completed interval with an exclusive end.
type Interval struct {
	Start time.Time
	End   time.Time
}
