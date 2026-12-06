package authn

// Principal identifies a verified caller by their stable Kizen user ID.
type Principal struct {
	UserID string
	Email  string
}
