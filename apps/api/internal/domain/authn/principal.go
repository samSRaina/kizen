package authn

// Principal identifies a verified caller by the authentication provider’s verified user ID.
type Principal struct {
	UserID string
	Email  string
}
