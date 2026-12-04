package dev_test

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/samSRaina/kizen/api/internal/adapter/auth/dev"
	"github.com/samSRaina/kizen/api/internal/domain/auth"
)

func TestDevAuthenticator(t *testing.T) {
	d := dev.New(auth.UserID("usr_dev_default"))

	t.Run("matches default dev token", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/test", nil)
		req.Header.Set("Authorization", "Bearer kz_dev")

		resp, ok, err := d.AuthenticateRequest(req)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if !ok || resp == nil || resp.Principal.UserID != "usr_dev_default" {
			t.Fatalf("expected usr_dev_default, got %v", resp)
		}
	})

	t.Run("matches X-Dev-User-ID header", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/test", nil)
		req.Header.Set("X-Dev-User-ID", "custom_tester")

		resp, ok, err := d.AuthenticateRequest(req)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if !ok || resp == nil || resp.Principal.UserID != "custom_tester" {
			t.Fatalf("expected custom_tester, got %v", resp)
		}
	})

	t.Run("skips unknown bearer token", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/test", nil)
		req.Header.Set("Authorization", "Bearer some_production_jwt_token")

		resp, ok, err := d.AuthenticateRequest(req)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if ok || resp != nil {
			t.Fatalf("expected ok=false for unknown token, got ok=%v", ok)
		}
	})

	t.Run("skips missing auth header", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/test", nil)
		resp, ok, err := d.AuthenticateRequest(req)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if ok || resp != nil {
			t.Fatalf("expected ok=false for missing header, got ok=%v", ok)
		}
	})
}
