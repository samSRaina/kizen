package workspace

import (
	openapi "github.com/samsraina/kizen/internal/transport/http/gen"

	domain "github.com/samsraina/kizen/internal/domain/workspace"
)

func toResponse(ws domain.Workspace) openapi.Workspace {
	return openapi.Workspace{
		Id:                ws.ID,
		OwnerId:           ws.OwnerID,
		Name:              ws.Name,
		Description:       ws.Description,
		DefaultHourlyRate: ws.HourlyRate,
		CreatedAt:         ws.CreatedAt,
		UpdatedAt:         ws.UpdatedAt,
	}
}
