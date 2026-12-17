-- name: EnsureBoard :exec
INSERT INTO boards(owner_id) VALUES($1) ON CONFLICT DO NOTHING;

-- name: LockBoard :one
SELECT revision FROM boards WHERE owner_id=$1 FOR UPDATE;

-- name: BumpBoard :exec
UPDATE boards SET revision=revision+1 WHERE owner_id=$1;

-- name: TaskParent :one
SELECT p.archived_at, w.archived_at AS workspace_archived_at FROM projects p JOIN workspaces w ON w.id=p.workspace_id
WHERE w.owner_id=$1 AND w.id=sqlc.arg(workspace_id) AND p.id=sqlc.arg(project_id) FOR SHARE OF p,w;

-- name: GetTask :one
SELECT sqlc.embed(t), ARRAY(SELECT l.label_id FROM task_labels l WHERE l.project_id=t.project_id AND l.task_id=t.id ORDER BY l.label_id)::uuid[] AS labels
FROM tasks t WHERE t.project_id=$1 AND t.id=$2;

-- name: ListTasks :many
SELECT sqlc.embed(t), ARRAY(SELECT l.label_id FROM task_labels l WHERE l.project_id=t.project_id AND l.task_id=t.id ORDER BY l.label_id)::uuid[] AS labels
FROM tasks t WHERE t.project_id=$1 AND (t.deleted_at IS NOT NULL)=sqlc.arg(deleted)::boolean
ORDER BY t.status,t.position,t.id;

-- name: CreateTask :one
INSERT INTO tasks(project_id,title,description,status,priority,start_date,target_date,position)
VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *;

-- name: SaveTask :one
UPDATE tasks SET title=$3,description=$4,status=$5,priority=$6,start_date=$7,target_date=$8,position=$9,deleted_at=$10
WHERE project_id=$1 AND id=$2 RETURNING *;

-- name: ClearLabels :exec
DELETE FROM task_labels WHERE project_id=$1 AND task_id=$2;

-- name: AttachLabels :execrows
INSERT INTO task_labels(project_id,task_id,label_id)
SELECT l.project_id,$2,l.id FROM labels l WHERE l.project_id=$1 AND l.id=ANY(sqlc.arg(ids)::uuid[]);

-- name: ColumnTail :one
SELECT COALESCE(max(position),0)::bigint FROM tasks
WHERE project_id=$1 AND status=$2 AND deleted_at IS NULL AND id<>$3;

-- name: ColumnHead :one
SELECT id FROM tasks WHERE project_id=$1 AND status=$2 AND deleted_at IS NULL
ORDER BY position,id LIMIT 1;

-- name: ColumnGap :one
SELECT dest.position AS upper_pos, COALESCE((
    SELECT prev.position FROM tasks prev
    WHERE prev.project_id=dest.project_id AND prev.status=dest.status
      AND prev.deleted_at IS NULL AND prev.id<>sqlc.arg(moving_id)
      AND prev.position<dest.position
    ORDER BY prev.position DESC LIMIT 1
),0)::bigint AS lower_pos
FROM tasks dest WHERE dest.project_id=sqlc.arg(project_id) AND dest.status=sqlc.arg(status)
AND dest.id=sqlc.arg(before_id) AND dest.deleted_at IS NULL;

-- name: ReindexColumn :exec
WITH ranked AS (
 SELECT t.id,row_number() OVER (ORDER BY t.position,t.id) AS n FROM tasks t
 WHERE t.project_id=$1 AND t.status=$2 AND t.deleted_at IS NULL AND t.id<>$3
)
UPDATE tasks SET position=ranked.n*1024 FROM ranked WHERE tasks.id=ranked.id;

-- name: ListLabels :many
SELECT * FROM labels WHERE project_id=$1 ORDER BY name,id;

-- name: CreateLabel :one
INSERT INTO labels(project_id,name) VALUES($1,$2) RETURNING *;

-- name: RenameLabel :one
UPDATE labels SET name=$3 WHERE project_id=$1 AND id=$2 RETURNING *;

-- name: DeleteLabel :execrows
DELETE FROM labels WHERE project_id=$1 AND id=$2;
