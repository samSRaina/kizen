package union

import (
	"errors"
	"net/http"

	"github.com/samSRaina/kizen/api/internal/domain/auth"
)

var _ auth.Request = (*Union)(nil)

// Union evaluates a chain of authenticators sequentially, first ok == true wins.
type Union struct {
	handlers []auth.Request
}

// New constructs a Union authenticator.
func New(handlers ...auth.Request) *Union {
	return &Union{handlers: handlers}
}

// AuthenticateRequest implements auth.Request.
func (u *Union) AuthenticateRequest(req *http.Request) (*auth.Response, bool, error) {
	var errs []error
	for _, handler := range u.handlers {
		resp, ok, err := handler.AuthenticateRequest(req)
		if err != nil {
			errs = append(errs, err)
			continue
		}
		if ok {
			return resp, true, nil
		}
	}
	return nil, false, errors.Join(errs...)
}
