package calendar

import "time"

// Date is a calendar day independent of a timestamp or UTC offset.
type Date struct {
	Year  int
	Month time.Month
	Day   int
}
