package workspace

import (
	"context"
	"testing"

	domain "github.com/samsraina/kizen/internal/domain/workspace"
)

type createRepositoryStub struct {
	domain.Repository
	create func(context.Context, domain.Workspace) (domain.Workspace, error)
}

func (r createRepositoryStub) Create(ctx context.Context, ws domain.Workspace) (domain.Workspace, error) {
	return r.create(ctx, ws)
}

func TestWorkspaceServiceNormalizesInput(t *testing.T) {
	service := NewService(createRepositoryStub{create: func(_ context.Context, ws domain.Workspace) (domain.Workspace, error) {
		if ws.OwnerID != "alice" || ws.Name != "Studio" || ws.HourlyRate != 0 {
			t.Fatalf("create called with workspace %+v", ws)
		}
		return domain.Workspace{ID: "created"}, nil
	}})
	ws, err := service.Create(t.Context(), "alice", CreateInput{Name: " Studio "})
	if err != nil || ws.ID != "created" {
		t.Fatalf("got %+v, error %v", ws, err)
	}
}
