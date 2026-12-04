package jwt_test

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"github.com/lestrrat-go/jwx/v4/jwa"
	"github.com/lestrrat-go/jwx/v4/jwk"
	"github.com/lestrrat-go/jwx/v4/jwt"
	authJWT "github.com/samSRaina/kizen/api/internal/adapter/auth/jwt"
	authDomain "github.com/samSRaina/kizen/api/internal/domain/auth"
)

func TestAuthenticator(t *testing.T) {
	ctx := context.Background()

	// 1. Generate an Ed25519 key pair for testing
	pubKey, privKey, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatalf("failed to generate ed25519 key: %v", err)
	}

	keyID := "test-key-1"
	jwkKey, err := jwk.Import[jwk.Key](pubKey)
	if err != nil {
		t.Fatalf("failed to create JWK from public key: %v", err)
	}
	if err := jwkKey.Set(jwk.KeyIDKey, keyID); err != nil {
		t.Fatalf("failed to set key ID on JWK: %v", err)
	}
	if err := jwkKey.Set(jwk.AlgorithmKey, jwa.EdDSA()); err != nil {
		t.Fatalf("failed to set algorithm on JWK: %v", err)
	}

	privJWK, err := jwk.Import[jwk.Key](privKey)
	if err != nil {
		t.Fatalf("failed to create JWK from private key: %v", err)
	}
	if err := privJWK.Set(jwk.KeyIDKey, keyID); err != nil {
		t.Fatalf("failed to set key ID on private JWK: %v", err)
	}

	jwks := jwk.NewSet()
	if err := jwks.AddKey(jwkKey); err != nil {
		t.Fatalf("failed to add key to set: %v", err)
	}

	// 2. Mock JWKS HTTP server
	mockJWKSServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(jwks)
	}))
	defer mockJWKSServer.Close()

	// Helper to sign test tokens
	signToken := func(userID string, expiry time.Time) string {
		tok, err := jwt.NewBuilder().
			Subject(userID).
			Expiration(expiry).
			IssuedAt(time.Now().Add(-1 * time.Minute)).
			Build()
		if err != nil {
			t.Fatalf("failed to build JWT: %v", err)
		}

		signed, err := jwt.Sign(tok, jwt.WithKey(jwa.EdDSA(), privJWK))
		if err != nil {
			t.Fatalf("failed to sign JWT: %v", err)
		}
		return string(signed)
	}

	// Instantiate the authenticator against our mock server
	authClient, err := authJWT.NewAuthenticator(ctx, mockJWKSServer.URL)
	if err != nil {
		t.Fatalf("failed to initialize Authenticator: %v", err)
	}

	t.Run("valid token returns correct identity", func(t *testing.T) {
		expectedUserID := "user_42"
		rawToken := signToken(expectedUserID, time.Now().Add(10*time.Minute))

		req := httptest.NewRequest(http.MethodGet, "/test", nil)
		req.Header.Set("Authorization", "Bearer "+rawToken)

		resp, ok, err := authClient.AuthenticateRequest(req)
		if err != nil {
			t.Fatalf("expected nil error, got: %v", err)
		}
		if !ok || resp == nil || resp.Principal == nil {
			t.Fatalf("expected ok=true and non-nil response")
		}

		if resp.Principal.UserID != authDomain.UserID(expectedUserID) {
			t.Errorf("expected UserID %q, got %q", expectedUserID, resp.Principal.UserID)
		}
	})

	t.Run("missing authorization header skips authenticator", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/test", nil)
		resp, ok, err := authClient.AuthenticateRequest(req)
		if err != nil {
			t.Fatalf("expected nil error, got: %v", err)
		}
		if ok || resp != nil {
			t.Fatalf("expected ok=false and nil resp for missing header, got ok=%v", ok)
		}
	})

	t.Run("non-bearer header skips authenticator", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/test", nil)
		req.Header.Set("Authorization", "Basic dXNlcjpwYXNz")
		resp, ok, err := authClient.AuthenticateRequest(req)
		if err != nil {
			t.Fatalf("expected nil error, got: %v", err)
		}
		if ok || resp != nil {
			t.Fatalf("expected ok=false for non-bearer auth")
		}
	})

	t.Run("empty bearer token returns ErrMissingToken", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/test", nil)
		req.Header.Set("Authorization", "Bearer ")
		_, ok, err := authClient.AuthenticateRequest(req)
		if ok {
			t.Fatalf("expected ok=false for empty token")
		}
		if !errors.Is(err, authDomain.ErrMissingToken) {
			t.Errorf("expected ErrMissingToken, got %v", err)
		}
	})

	t.Run("expired token returns ErrInvalidToken", func(t *testing.T) {
		expiredToken := signToken("user_42", time.Now().Add(-5*time.Minute))
		req := httptest.NewRequest(http.MethodGet, "/test", nil)
		req.Header.Set("Authorization", "Bearer "+expiredToken)

		_, ok, err := authClient.AuthenticateRequest(req)
		if ok {
			t.Fatalf("expected ok=false for expired token")
		}
		if !errors.Is(err, authDomain.ErrInvalidToken) {
			t.Errorf("expected ErrInvalidToken, got %v", err)
		}
	})

	t.Run("tampered token fails verification", func(t *testing.T) {
		rawToken := signToken("user_42", time.Now().Add(10*time.Minute))
		tamperedToken := rawToken + "corrupted"
		req := httptest.NewRequest(http.MethodGet, "/test", nil)
		req.Header.Set("Authorization", "Bearer "+tamperedToken)

		_, ok, err := authClient.AuthenticateRequest(req)
		if ok {
			t.Fatalf("expected ok=false for tampered token")
		}
		if !errors.Is(err, authDomain.ErrInvalidToken) {
			t.Errorf("expected ErrInvalidToken for tampered token, got %v", err)
		}
	})

	t.Run("recovers immediately when JWKS becomes available after startup", func(t *testing.T) {
		var ready atomic.Bool
		lateServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if !ready.Load() {
				http.Error(w, "starting up", http.StatusServiceUnavailable)
				return
			}
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(jwks)
		}))
		defer lateServer.Close()

		lateCtx, cancel := context.WithCancel(context.Background())
		defer cancel()

		// JWKS fails during NewAuthenticator startup
		lateAuth, err := authJWT.NewAuthenticator(lateCtx, lateServer.URL)
		if err != nil {
			t.Fatalf("expected non-fatal initialization, got: %v", err)
		}

		// Simulate web service becoming ready afterwards
		ready.Store(true)

		rawToken := signToken("late_user", time.Now().Add(10*time.Minute))
		req := httptest.NewRequest(http.MethodGet, "/test", nil)
		req.Header.Set("Authorization", "Bearer "+rawToken)

		resp, ok, err := lateAuth.AuthenticateRequest(req)
		if err != nil {
			t.Fatalf("expected request to recover and succeed, got: %v", err)
		}
		if !ok || resp == nil || resp.Principal.UserID != "late_user" {
			t.Fatalf("expected authenticated late_user, got ok=%v resp=%+v", ok, resp)
		}
	})
}
