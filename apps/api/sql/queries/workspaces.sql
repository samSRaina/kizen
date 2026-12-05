-- name: CreateWorkspace :one
INSERT INTO workspaces (owner_id, name, description, default_hourly_rate)
VALUES ($1, $2, $3, $4)
RETURNING id, owner_id, name, description, default_hourly_rate, created_at, updated_at;

-- name: ListWorkspacesByOwner :many
SELECT id, owner_id, name, description, default_hourly_rate, created_at, updated_at
FROM workspaces
WHERE owner_id = $1
ORDER BY created_at DESC, id DESC;

-- name: GetWorkspaceByOwner :one
SELECT id, owner_id, name, description, default_hourly_rate, created_at, updated_at
FROM workspaces
WHERE id = $1 AND owner_id = $2;
