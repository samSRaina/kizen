package union_test

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/samSRaina/kizen/api/internal/adapter/auth/union"
	"github.com/samSRaina/kizen/api/internal/domain/auth"
)

type mockAuthenticator struct {
	resp *auth.Response
	ok   bool
	err  error
}

func (m *mockAuthenticator) AuthenticateRequest(req *http.Request) (*auth.Response, bool, error) {
	return m.resp, m.ok, m.err
}

func TestUnionAuthenticator(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/test", nil)

	t.Run("first authenticator succeeds", func(t *testing.T) {
		p1 := &auth.Principal{UserID: "usr_1"}
		h1 := &mockAuthenticator{resp: &auth.Response{Principal: p1}, ok: true}
		h2 := &mockAuthenticator{resp: &auth.Response{Principal: &auth.Principal{UserID: "usr_2"}}, ok: true}

		u := union.New(h1, h2)
		resp, ok, err := u.AuthenticateRequest(req)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if !ok || resp == nil || resp.Principal.UserID != "usr_1" {
			t.Fatalf("expected usr_1, got %v", resp)
		}
	})

	t.Run("first skips and second succeeds", func(t *testing.T) {
		h1 := &mockAuthenticator{ok: false}
		p2 := &auth.Principal{UserID: "usr_2"}
		h2 := &mockAuthenticator{resp: &auth.Response{Principal: p2}, ok: true}

		u := union.New(h1, h2)
		resp, ok, err := u.AuthenticateRequest(req)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if !ok || resp == nil || resp.Principal.UserID != "usr_2" {
			t.Fatalf("expected usr_2, got %v", resp)
		}
	})

	t.Run("first fails with error but second succeeds", func(t *testing.T) {
		h1 := &mockAuthenticator{err: errors.New("token expired")}
		p2 := &auth.Principal{UserID: "usr_2"}
		h2 := &mockAuthenticator{resp: &auth.Response{Principal: p2}, ok: true}

		u := union.New(h1, h2)
		resp, ok, err := u.AuthenticateRequest(req)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if !ok || resp == nil || resp.Principal.UserID != "usr_2" {
			t.Fatalf("expected usr_2, got %v", resp)
		}
	})

	t.Run("all fail and error is joined", func(t *testing.T) {
		err1 := errors.New("err 1")
		err2 := errors.New("err 2")
		h1 := &mockAuthenticator{err: err1}
		h2 := &mockAuthenticator{err: err2}

		u := union.New(h1, h2)
		resp, ok, err := u.AuthenticateRequest(req)
		if ok || resp != nil {
			t.Fatalf("expected failure, got ok=%v, resp=%v", ok, resp)
		}
		if err == nil {
			t.Fatal("expected joined error, got nil")
		}
		if !errors.Is(err, err1) || !errors.Is(err, err2) {
			t.Fatalf("expected joined errors, got: %v", err)
		}
	})

	t.Run("no handlers match", func(t *testing.T) {
		h1 := &mockAuthenticator{ok: false}
		h2 := &mockAuthenticator{ok: false}

		u := union.New(h1, h2)
		resp, ok, err := u.AuthenticateRequest(req)
		if ok || resp != nil || err != nil {
			t.Fatalf("expected nil resp, false ok, nil err, got ok=%v, resp=%v, err=%v", ok, resp, err)
		}
	})
}
