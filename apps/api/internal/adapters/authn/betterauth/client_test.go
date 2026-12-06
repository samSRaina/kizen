package betterauth

import (
	"net/http"
	"testing"
)

// roundTripFunc names a function type so we can give it the RoundTrip method
// required by http.RoundTripper. Each test can supply its own HTTP response.
type roundTripFunc func(*http.Request) (*http.Response, error)

// RoundTrip is the method http.Client calls to send a request. Here, f is the
// function supplied by the test, so f(req) handles the request in memory.
func (f roundTripFunc) RoundTrip(req *http.Request) (*http.Response, error) {
	return f(req)
}

// A caller with no session token has no verified identity. The adapter can
// determine that locally, so Better Auth should receive zero requests.
func TestVerifySessionEmptyToken(t *testing.T) {
	client, err := New("http://auth.test", "better-auth.session_token")
	if err != nil {
		t.Fatal(err)
	}

	// If VerifySession calls the HTTP client, this function runs and fails the
	// test. Returning 401 would also lead to (nil, nil), so checking the return
	// values alone would miss the unnecessary trip to Better Auth.
	client.client.Transport = roundTripFunc(func(*http.Request) (*http.Response, error) {
		t.Error("VerifySession sent an HTTP request for an empty token")
		return &http.Response{StatusCode: http.StatusUnauthorized, Body: http.NoBody}, nil
	})

	// The empty string represents a missing token. We expect a nil principal
	// because nobody is signed in, and a nil error because that is routine.
	principal, err := client.VerifySession(t.Context(), "")
	if err != nil {
		t.Fatalf("VerifySession returned an unexpected error: %v", err)
	}
	if principal != nil {
		t.Error("VerifySession returned a principal for an empty token")
	}
}
