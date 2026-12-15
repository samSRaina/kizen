package task

type Status string

const (
	Backlog    Status = "backlog"
	ToDo       Status = "todo"
	Canceled   Status = "canceled"
	InProgress Status = "inprogress"
	Done       Status = "done"
)

func (s Status) Valid() bool {
	switch s {
	case Backlog, ToDo, InProgress, Canceled, Done:
		return true
	default:
		return false
	}
}

type Priority string

const (
	Low      Priority = "low"
	Medium   Priority = "medium"
	High     Priority = "high"
	Critical Priority = "critical"
)

func (p Priority) Valid() bool {
	switch p {
	case Low, Medium, High, Critical:
		return true
	default:
		return false
	}
}
