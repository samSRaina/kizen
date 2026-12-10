package httpx

import (
	"encoding/json"
	"net/http"

	openapi "github.com/samsraina/kizen/internal/transport/http/gen"
)

func Details(status int, detail string) openapi.ProblemDetails {
	title := http.StatusText(status)
	if title == "" {
		title = "Error"
	}
	aboutBlank := "about:blank"
	p := openapi.ProblemDetails{
		Type:   &aboutBlank,
		Title:  title,
		Status: int32(status),
	}
	if detail != "" {
		p.Detail = &detail
	}
	return p
}

func BadRequest(detail string) openapi.Problem400ApplicationProblemPlusJSONResponse {
	return openapi.Problem400ApplicationProblemPlusJSONResponse(Details(http.StatusBadRequest, detail))
}

func Unauthorized(detail string) openapi.Problem401ApplicationProblemPlusJSONResponse {
	return openapi.Problem401ApplicationProblemPlusJSONResponse(Details(http.StatusUnauthorized, detail))
}

func NotFound(detail string) openapi.Problem404ApplicationProblemPlusJSONResponse {
	return openapi.Problem404ApplicationProblemPlusJSONResponse(Details(http.StatusNotFound, detail))
}

func ServiceUnavailable(detail string) openapi.Problem503ApplicationProblemPlusJSONResponse {
	return openapi.Problem503ApplicationProblemPlusJSONResponse(Details(http.StatusServiceUnavailable, detail))
}

// Write serializes an RFC 9457 Problem Details response to w with Content-Type
// "application/problem+json", setting instance to r.URL.Path when available.
// It is used by middleware and router error hooks outside strict-server
// handlers, where OpenAPI-generated response wrappers are not in scope. If
// marshaling fails, it falls back to http.Error with the same status code.
func Write(w http.ResponseWriter, r *http.Request, status int, detail string) {
	p := Details(status, detail)
	if r != nil && r.URL != nil && r.URL.Path != "" {
		instance := r.URL.Path
		p.Instance = &instance
	}
	body, err := json.Marshal(p)
	if err != nil {
		http.Error(w, http.StatusText(status), status)
		return
	}
	w.Header().Set("Content-Type", "application/problem+json")
	w.WriteHeader(status)
	_, _ = w.Write(body)
}
