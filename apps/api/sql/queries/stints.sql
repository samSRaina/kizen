-- name: ListStints :many
SELECT * FROM effective_stints s
WHERE s.owner_id=sqlc.arg(owner_id) AND s.project_id=sqlc.arg(project_id)
  AND s.started_at < sqlc.arg(until_time)::timestamptz
  AND (s.ended_at IS NULL OR s.ended_at > sqlc.arg(from_time)::timestamptz)
  AND (sqlc.arg(include_excluded)::boolean OR NOT s.excluded)
ORDER BY s.started_at DESC,s.id DESC;

-- name: GetStint :one
SELECT * FROM effective_stints s
WHERE s.owner_id=$1 AND s.project_id=$2 AND s.id=$3;

-- name: StintOverlap :one
SELECT EXISTS (
    SELECT 1 FROM effective_stints s
    WHERE s.owner_id=sqlc.arg(owner_id) AND NOT s.excluded
      AND s.id IS DISTINCT FROM sqlc.narg(ignore_id)::uuid
      AND s.started_at < sqlc.arg(end_time)::timestamptz
      AND (s.ended_at IS NULL OR (s.ended_at > s.started_at AND s.ended_at > sqlc.arg(start_time)::timestamptz))
);

-- name: InsertManualStint :one
INSERT INTO stints(owner_id,project_id,task_id,source,description,started_at,ended_at)
VALUES ($1,$2,$3,'manual',$4,$5,$6) RETURNING id;

-- name: StartProjectStint :one
INSERT INTO stints(owner_id,project_id,description,started_at,last_seen)
VALUES ($1,$2,$3,$4,$4) RETURNING id;

-- name: AddStintRevision :exec
INSERT INTO stint_revisions(stint_id,revision,started_at,ended_at,excluded,reason,changed_by)
VALUES ($1,$2,$3,$4,$5,$6,$7);

-- name: StintHistory :many
SELECT r.* FROM stint_revisions r JOIN stints s ON s.id=r.stint_id
WHERE s.owner_id=$1 AND s.project_id=$2 AND s.id=$3 ORDER BY r.revision;
