package handler

import (
	"context"

	openapi "github.com/samsraina/kizen/internal/transport/http/gen"
	"github.com/samsraina/kizen/internal/transport/http/httpx"
)

type HealthHandler struct {
	checkDB func(context.Context) error
}

func NewHealthHandler(checkDB func(context.Context) error) HealthHandler {
	return HealthHandler{checkDB: checkDB}
}

func (h HealthHandler) GetHealth(ctx context.Context, _ openapi.GetHealthRequestObject) (openapi.GetHealthResponseObject, error) {
	if errResp, ok := h.dbUnavailable(ctx); ok {
		return openapi.GetHealth503ApplicationProblemPlusJSONResponse{
			Problem503ApplicationProblemPlusJSONResponse: errResp,
		}, nil
	}
	return openapi.GetHealth204Response{}, nil
}

func (h HealthHandler) HeadHealth(ctx context.Context, _ openapi.HeadHealthRequestObject) (openapi.HeadHealthResponseObject, error) {
	if errResp, ok := h.dbUnavailable(ctx); ok {
		return openapi.HeadHealth503ApplicationProblemPlusJSONResponse{
			Problem503ApplicationProblemPlusJSONResponse: errResp,
		}, nil
	}
	return openapi.HeadHealth204Response{}, nil
}

func (h HealthHandler) dbUnavailable(ctx context.Context) (openapi.Problem503ApplicationProblemPlusJSONResponse, bool) {
	if h.checkDB == nil || h.checkDB(ctx) != nil {
		return httpx.ServiceUnavailable("database unavailable"), true
	}
	return openapi.Problem503ApplicationProblemPlusJSONResponse{}, false
}
