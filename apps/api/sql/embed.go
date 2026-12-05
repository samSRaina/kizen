package migrations

import "embed"

// Dumps contains the SQL migrations packaged with the API binary.
//
//go:embed migrations/*.sql
var Dumps embed.FS
