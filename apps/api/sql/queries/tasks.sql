-- name: CreateTask :one
INSERT INTO tasks (project_id, title, status)
SELECT p.id, sqlc.arg(title)::text, sqlc.arg(status)::text
FROM projects p JOIN workspaces w ON w.id = p.workspace_id
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id) AND p.id = sqlc.arg(project_id)
RETURNING *;

-- name: GetTask :one
SELECT t.* FROM tasks t
JOIN projects p ON p.id = t.project_id
JOIN workspaces w ON w.id = p.workspace_id
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id) AND p.id = sqlc.arg(project_id)
  AND t.id = sqlc.arg(task_id) AND t.deleted_at IS NULL;

-- name: ListTasks :many
SELECT t.* FROM tasks t
JOIN projects p ON p.id = t.project_id
JOIN workspaces w ON w.id = p.workspace_id
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id) AND p.id = sqlc.arg(project_id)
  AND (t.deleted_at IS NOT NULL) = sqlc.arg(deleted)::boolean
ORDER BY t.created_at DESC, t.id DESC;

-- name: SetTaskStatus :one
UPDATE tasks t SET status = sqlc.arg(status)
FROM projects p JOIN workspaces w ON w.id = p.workspace_id
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id) AND p.id = sqlc.arg(project_id)
  AND t.project_id = p.id AND t.id = sqlc.arg(task_id) AND t.deleted_at IS NULL
RETURNING t.*;

-- name: DeleteTask :execrows
UPDATE tasks t SET deleted_at = COALESCE(t.deleted_at, now())
FROM projects p JOIN workspaces w ON w.id = p.workspace_id
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id) AND p.id = sqlc.arg(project_id)
  AND t.project_id = p.id AND t.id = sqlc.arg(task_id);

-- name: RestoreTask :one
UPDATE tasks t SET deleted_at = NULL
FROM projects p JOIN workspaces w ON w.id = p.workspace_id
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id) AND p.id = sqlc.arg(project_id)
  AND t.project_id = p.id AND t.id = sqlc.arg(task_id)
RETURNING t.*;
