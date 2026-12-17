package handler

import (
	"context"

	"github.com/samsraina/kizen/internal/domain/stint"
	api "github.com/samsraina/kizen/internal/transport/http/gen"
	"github.com/samsraina/kizen/internal/transport/http/middleware"
)

type StintHandler struct {
	service stint.UseCases
}

func NewStintHandler(service stint.UseCases) *StintHandler {
	return &StintHandler{service: service}
}

func stintResponse(v stint.Stint) api.Stint {
	return api.Stint{
		Id: v.ID, WorkspaceId: v.WorkspaceID, ProjectId: v.ProjectID, TaskId: v.TaskID,
		Source: api.StintSource(v.Source), Description: v.Description, CreatedAt: v.CreatedAt,
		OriginalStart: v.OriginalStart, OriginalEnd: v.OriginalEnd,
		StartedAt: v.StartedAt, EndedAt: v.EndedAt, Revision: v.Revision, Excluded: v.Excluded,
	}
}

func (h *StintHandler) ListStints(ctx context.Context, req api.ListStintsRequestObject) (api.ListStintsResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	p := req.Params
	values, err := h.service.List(ctx, scope, stint.Filter{
		Interval:        stint.Interval{Start: p.From, End: p.Until},
		IncludeExcluded: p.IncludeExcluded != nil && *p.IncludeExcluded,
	})
	if err != nil {
		return nil, err
	}
	out := make(api.ListStints200JSONResponse, len(values))
	for i, v := range values {
		out[i] = stintResponse(v)
	}
	return out, nil
}

func (h *StintHandler) GetStint(ctx context.Context, req api.GetStintRequestObject) (api.GetStintResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	v, err := h.service.Get(ctx, scope, req.StintID)
	if err != nil {
		return nil, err
	}
	return api.GetStint200JSONResponse(stintResponse(v)), nil
}

func (h *StintHandler) CreateManualStint(ctx context.Context, req api.CreateManualStintRequestObject) (api.CreateManualStintResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	b := req.Body
	if b == nil {
		return nil, errMissingBody
	}
	v, err := h.service.CreateManual(ctx, scope, stint.ManualInput{
		Interval: stint.Interval{Start: b.StartedAt, End: b.EndedAt},
		TaskID:   b.TaskId, Description: b.Description,
	})
	if err != nil {
		return nil, err
	}
	return api.CreateManualStint201JSONResponse(stintResponse(v)), nil
}

func (h *StintHandler) StartProjectStint(ctx context.Context, req api.StartProjectStintRequestObject) (api.StartProjectStintResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	b := req.Body
	if b == nil || !middleware.Present(ctx, "expected_revision") {
		return nil, errMissingBody
	}
	v, err := h.service.Start(ctx, scope, stint.StartInput{ExpectedRevision: b.ExpectedRevision, Description: b.Description})
	if err != nil {
		return nil, err
	}
	return api.StartProjectStint201JSONResponse(stintResponse(v)), nil
}

func (h *StintHandler) ReviseStint(ctx context.Context, req api.ReviseStintRequestObject) (api.ReviseStintResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	b := req.Body
	if b == nil || !middleware.Present(ctx, "expected_revision") || !middleware.Present(ctx, "excluded") {
		return nil, errMissingBody
	}
	v, err := h.service.Revise(ctx, scope, req.StintID, stint.RevisionInput{
		Interval:         stint.Interval{Start: b.StartedAt, End: b.EndedAt},
		ExpectedRevision: b.ExpectedRevision, Excluded: b.Excluded, Reason: b.Reason,
	})
	if err != nil {
		return nil, err
	}
	return api.ReviseStint201JSONResponse(stintResponse(v)), nil
}

func (h *StintHandler) ListStintRevisions(ctx context.Context, req api.ListStintRevisionsRequestObject) (api.ListStintRevisionsResponseObject, error) {
	scope, err := taskScope(ctx, req.WorkspaceID, req.ProjectID)
	if err != nil {
		return nil, err
	}
	rows, err := h.service.History(ctx, scope, req.StintID)
	if err != nil {
		return nil, err
	}
	out := make(api.ListStintRevisions200JSONResponse, len(rows))
	for i, r := range rows {
		out[i] = api.StintRevision{StintId: r.StintID, Revision: r.Revision,
			StartedAt: r.Start, EndedAt: r.End, Reason: r.Reason, Excluded: r.Excluded,
			ChangedAt: r.ChangedAt, ChangedBy: r.ChangedBy}
	}
	return out, nil
}
