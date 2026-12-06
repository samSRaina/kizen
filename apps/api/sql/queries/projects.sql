-- name: CreateProject :one
INSERT INTO projects (workspace_id, name)
SELECT w.id, sqlc.arg(name)::text FROM workspaces w
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id)
RETURNING *;

-- name: GetProject :one
SELECT p.* FROM projects p JOIN workspaces w ON w.id = p.workspace_id
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id) AND p.id = sqlc.arg(project_id);

-- name: ListProjects :many
SELECT p.* FROM projects p JOIN workspaces w ON w.id = p.workspace_id
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id)
ORDER BY p.created_at DESC, p.id DESC;
