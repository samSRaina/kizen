-- name: CreateProject :one
INSERT INTO projects (workspace_id, name, description)
SELECT w.id, sqlc.arg(name)::text, sqlc.narg(description)::text FROM workspaces w
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id)
RETURNING *;

-- name: GetProject :one
SELECT p.* FROM projects p JOIN workspaces w ON w.id = p.workspace_id
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id) AND p.id = sqlc.arg(project_id)
  AND p.archived_at IS NULL;

-- name: ListProjects :many
SELECT p.* FROM projects p JOIN workspaces w ON w.id = p.workspace_id
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id)
  AND p.archived_at IS NULL
ORDER BY p.created_at DESC, p.id DESC;

-- name: ArchiveProject :execrows
UPDATE projects p SET archived_at = COALESCE(p.archived_at, now())
FROM workspaces w
WHERE w.id = p.workspace_id
  AND w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id) AND p.id = sqlc.arg(project_id);
