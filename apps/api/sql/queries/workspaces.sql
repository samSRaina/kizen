-- name: CreateWorkspace :one
INSERT INTO workspaces (owner_id, name, description, default_hourly_rate)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: ListWorkspacesByOwner :many
SELECT *
FROM workspaces
WHERE owner_id = $1 AND (archived_at IS NOT NULL) = sqlc.arg(archived)::boolean
ORDER BY created_at DESC, id DESC;

-- name: GetWorkspaceByOwner :one
SELECT *
FROM workspaces
WHERE id = $1 AND owner_id = $2;

-- name: UpdateWorkspace :one
UPDATE workspaces SET
    name = COALESCE(sqlc.narg(name)::text, name),
    description = CASE WHEN sqlc.arg(set_description)::boolean
        THEN sqlc.narg(description)::text ELSE description END,
    default_hourly_rate = COALESCE(sqlc.narg(hourly_rate)::integer, default_hourly_rate),
    updated_at = clock_timestamp()
WHERE id = sqlc.arg(id) AND owner_id = sqlc.arg(owner_id) AND archived_at IS NULL
RETURNING *;

-- name: SetWorkspaceArchive :exec
UPDATE workspaces SET archived_at = CASE WHEN sqlc.arg(archived)::boolean
    THEN sqlc.arg(at_time)::timestamptz ELSE NULL END, updated_at = sqlc.arg(at_time)
WHERE id = sqlc.arg(id) AND owner_id = sqlc.arg(owner_id);

-- name: WorkspaceContainsProject :one
SELECT EXISTS (
    SELECT 1 FROM projects p
    JOIN workspaces w ON w.id=p.workspace_id
    WHERE p.id=sqlc.arg(project_id) AND w.id=sqlc.arg(workspace_id) AND w.owner_id=sqlc.arg(owner_id)
);
