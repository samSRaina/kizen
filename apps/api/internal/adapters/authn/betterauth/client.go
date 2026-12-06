package betterauth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"time"

	"github.com/samsraina/kizen/internal/domain/authn"
)

// Client resolves browser sessions through the internal Better Auth service.
type Client struct {
	endpoint   string
	cookieName string
	client     *http.Client
}

var _ authn.SessionVerifier = (*Client)(nil)

// New validates the cookie name, checks that origin is an HTTP or HTTPS origin
// and builds the internal /api/auth/get-session URL.
// It stores that URL and the cookie name in a reusable Client. ..self-documented
func New(origin, cookieName string) (*Client, error) {
	if err := (&http.Cookie{Name: cookieName}).Valid(); err != nil {
		return nil, errors.New("invalid session cookie name")
	}

	endpoint, err := url.Parse(origin)
	if err != nil || (endpoint.Scheme != "http" && endpoint.Scheme != "https") ||
		endpoint.Hostname() == "" || endpoint.User != nil ||
		(endpoint.Path != "" && endpoint.Path != "/") ||
		endpoint.ForceQuery || endpoint.RawQuery != "" || endpoint.Fragment != "" {
		return nil, errors.New("AUTH_INTERNAL_URL must be an HTTP or HTTPS origin")
	}
	endpoint.Path = "/api/auth/get-session"
	endpoint.RawQuery = "disableCookieCache=true&disableRefresh=true"

	return &Client{
		endpoint:   endpoint.String(),
		cookieName: cookieName,
		client: &http.Client{
			Timeout: 5 * time.Second,
			CheckRedirect: func(*http.Request, []*http.Request) error {
				return http.ErrUseLastResponse
			},
		},
	}, nil
}

func (c *Client) VerifySession(ctx context.Context, sessionToken string) (*authn.Principal, error) {
	if sessionToken == "" {
		return nil, nil
	}

	cookie := &http.Cookie{Name: c.cookieName, Value: sessionToken}
	if err := cookie.Valid(); err != nil {
		return nil, nil
	}

	// prep the outgoing request to auth endpoint
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.endpoint, nil)
	if err != nil {
		return nil, fmt.Errorf("build session verification request: %w", err)
	}
	req.AddCookie(cookie)

	resp, err := c.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("call Better Auth: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusUnauthorized {
		return nil, nil
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("Better Auth returned HTTP %d", resp.StatusCode)
	}

	const maxResponseBytes = 64 << 10
	body, err := io.ReadAll(io.LimitReader(resp.Body, maxResponseBytes+1))
	if err != nil {
		return nil, fmt.Errorf("read Better Auth session: %w", err)
	}
	if len(body) > maxResponseBytes {
		return nil, errors.New("Better Auth session response is too large")
	}

	var result *struct {
		Session struct {
			UserID string `json:"userId"`
		} `json:"session"`
		User struct {
			ID    string `json:"id"`
			Email string `json:"email"`
		} `json:"user"`
	}
	if err := json.Unmarshal(body, &result); err != nil {
		return nil, fmt.Errorf("decode Better Auth session: %w", err)
	}
	if result == nil {
		return nil, nil
	}

	// The user ID must be nonempty and session.userId must equal user.id.
	if result.User.ID == "" || result.Session.UserID != result.User.ID {
		return nil, errors.New("Better Auth returned an inconsistent identity")
	}

	// We verified caller. Workspace ownership is checked later
	return &authn.Principal{
		UserID: result.User.ID,
		Email:  result.User.Email,
	}, nil
}
