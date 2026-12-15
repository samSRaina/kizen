-- name: ActiveStint :one
SELECT * FROM stints WHERE owner_id=$1 AND ended_at IS NULL;

-- name: BeginStint :exec
INSERT INTO stints(owner_id,task_id,started_at,last_seen) VALUES($1,$2,$3,$3);

-- name: EndStint :exec
UPDATE stints SET ended_at=sqlc.arg(at_time)::timestamptz WHERE owner_id=$1 AND ended_at IS NULL;

-- name: Pulse :exec
UPDATE stints SET last_seen=clock_timestamp() WHERE owner_id=$1 AND ended_at IS NULL;

-- name: ExpiredOwners :many
SELECT owner_id FROM stints WHERE ended_at IS NULL AND last_seen<=clock_timestamp()-interval '2 minutes' LIMIT 100;

-- name: StintProject :one
SELECT t.project_id FROM tasks t JOIN projects p ON p.id=t.project_id JOIN workspaces w ON w.id=p.workspace_id
WHERE w.owner_id=$1 AND t.id=$2;

-- name: BoardMove :one
SELECT fingerprint FROM board_moves WHERE owner_id=$1 AND operation_id=$2;

-- name: RecordMove :exec
INSERT INTO board_moves(owner_id,operation_id,fingerprint) VALUES($1,$2,$3);

-- name: BoardTime :one
SELECT clock_timestamp()::timestamptz AS current_time_utc;

-- name: StintEnded :one
SELECT EXISTS(SELECT 1 FROM stints WHERE owner_id=$1 AND id=$2 AND ended_at IS NOT NULL);
