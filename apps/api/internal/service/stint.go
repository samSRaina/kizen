package service

import (
	"context"
	"time"
	"uuid"

	"github.com/samsraina/kizen/internal/domain/stint"
	"github.com/samsraina/kizen/internal/domain/task"
)

type StintService struct {
	repository stint.EntryRepository
}

func NewStintService(repository stint.EntryRepository) *StintService {
	return &StintService{repository: repository}
}

func (s *StintService) List(ctx context.Context, scope task.Scope, filter stint.Filter) ([]stint.Stint, error) {
	f, err := filter.Validated()
	if err != nil {
		return nil, err
	}
	return s.repository.List(ctx, scope, f)
}

func (s *StintService) Get(ctx context.Context, scope task.Scope, id uuid.UUID) (stint.Stint, error) {
	return s.repository.Get(ctx, scope, id)
}

func (s *StintService) CreateManual(ctx context.Context, scope task.Scope, input stint.ManualInput) (stint.Stint, error) {
	in, err := input.Validated(time.Now())
	if err != nil {
		return stint.Stint{}, err
	}
	return s.repository.CreateManual(ctx, scope, in)
}

func (s *StintService) Start(ctx context.Context, scope task.Scope, input stint.StartInput) (stint.Stint, error) {
	in, err := input.Validated()
	if err != nil {
		return stint.Stint{}, err
	}
	return s.repository.Start(ctx, scope, in)
}

func (s *StintService) Revise(ctx context.Context, scope task.Scope, id uuid.UUID, input stint.RevisionInput) (stint.Stint, error) {
	in, err := input.Validated(time.Now())
	if err != nil {
		return stint.Stint{}, err
	}
	return s.repository.Revise(ctx, scope, id, in)
}

func (s *StintService) History(ctx context.Context, scope task.Scope, id uuid.UUID) ([]stint.Revision, error) {
	return s.repository.History(ctx, scope, id)
}
