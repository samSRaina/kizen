-- name: CreateProject :one
INSERT INTO projects (workspace_id, name, description)
SELECT w.id, sqlc.arg(name)::text, sqlc.narg(description)::text FROM workspaces w
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id) AND w.archived_at IS NULL FOR SHARE OF w
RETURNING *;

-- name: GetProject :one
SELECT p.* FROM projects p JOIN workspaces w ON w.id = p.workspace_id
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id) AND p.id = sqlc.arg(project_id);

-- name: ListProjects :many
SELECT p.* FROM projects p JOIN workspaces w ON w.id = p.workspace_id
WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id)
  AND (p.archived_at IS NOT NULL) = sqlc.arg(archived)::boolean
ORDER BY p.created_at DESC, p.id DESC;

-- name: ArchiveProject :execrows
UPDATE projects p SET archived_at = COALESCE(p.archived_at, now())
FROM workspaces w
WHERE w.archived_at IS NULL AND w.id = p.workspace_id
  AND w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id) AND p.id = sqlc.arg(project_id);

-- name: UpdateProject :one
UPDATE projects p SET
    name = COALESCE(sqlc.narg(name)::text, p.name),
    description = CASE WHEN sqlc.arg(set_description)::boolean
                       THEN sqlc.narg(description)::text ELSE p.description END
WHERE p.id = sqlc.arg(project_id) AND p.workspace_id = sqlc.arg(workspace_id)
  AND p.archived_at IS NULL
  AND EXISTS (
      SELECT 1 FROM workspaces w
      WHERE w.id = sqlc.arg(workspace_id) AND w.owner_id = sqlc.arg(owner_id)
        AND w.archived_at IS NULL
      FOR SHARE
  )
RETURNING p.*;

-- name: RestoreProject :execrows
UPDATE projects p SET archived_at = NULL
FROM workspaces w
WHERE w.archived_at IS NULL AND w.id = p.workspace_id AND w.id = sqlc.arg(workspace_id)
  AND w.owner_id = sqlc.arg(owner_id) AND p.id = sqlc.arg(project_id)
  AND p.archived_at IS NOT NULL;
