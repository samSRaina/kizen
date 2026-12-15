-- +goose Up
ALTER TABLE tasks DROP CONSTRAINT tasks_status_check,
    ADD CONSTRAINT task_status CHECK (status IN ('backlog','todo','inprogress','canceled','done')),
    ADD COLUMN description text NOT NULL DEFAULT '',
    ADD COLUMN priority text CHECK (priority IN ('low','medium','high','critical')),
    ADD COLUMN start_date date,
    ADD COLUMN target_date date,
    ADD CHECK (target_date >= start_date),
    ADD COLUMN position bigint,
    ADD UNIQUE (project_id,id);

-- Legacy active tasks have no reliable start timestamp.
UPDATE tasks SET status='todo' WHERE status='inprogress';
WITH ranked AS (
    SELECT id, row_number() OVER (PARTITION BY project_id,status ORDER BY created_at,id) AS n FROM tasks
)
UPDATE tasks SET position=ranked.n*1024 FROM ranked WHERE tasks.id=ranked.id;
ALTER TABLE tasks ALTER COLUMN position SET NOT NULL;
CREATE INDEX task_order ON tasks(project_id,status,position,id) WHERE deleted_at IS NULL;
CREATE INDEX task_trash ON tasks(project_id,deleted_at) WHERE deleted_at IS NOT NULL;

CREATE TABLE labels (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name text NOT NULL CHECK (btrim(name)<>''),
    UNIQUE(project_id,id)
);
CREATE UNIQUE INDEX label_name ON labels(project_id,lower(name));
CREATE TABLE task_labels (
    project_id uuid NOT NULL,
    task_id uuid NOT NULL,
    label_id uuid NOT NULL,
    PRIMARY KEY(project_id,task_id,label_id),
    FOREIGN KEY(project_id,task_id) REFERENCES tasks(project_id,id) ON DELETE CASCADE,
    FOREIGN KEY(project_id,label_id) REFERENCES labels(project_id,id) ON DELETE CASCADE
);
CREATE INDEX task_labels_by_label ON task_labels(project_id,label_id);
CREATE TABLE boards (
    owner_id text PRIMARY KEY,
    revision bigint NOT NULL DEFAULT 0
);
CREATE TABLE stints (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id text NOT NULL REFERENCES boards(owner_id),
    task_id uuid NOT NULL REFERENCES tasks(id),
    started_at timestamptz NOT NULL,
    last_seen timestamptz NOT NULL,
    ended_at timestamptz,
    CHECK (started_at <= last_seen AND last_seen <= ended_at)
);
CREATE UNIQUE INDEX active_owner ON stints(owner_id) WHERE ended_at IS NULL;
CREATE UNIQUE INDEX active_task ON stints(task_id) WHERE ended_at IS NULL;
CREATE INDEX active_expiry ON stints(last_seen) WHERE ended_at IS NULL;
CREATE TABLE board_moves (
    owner_id text REFERENCES boards(owner_id),
    operation_id uuid,
    fingerprint text NOT NULL,
    PRIMARY KEY(owner_id,operation_id)
);

-- +goose Down
DROP TABLE board_moves,stints,boards,task_labels,labels;
DROP INDEX task_order,task_trash;
UPDATE tasks SET status='backlog' WHERE status IN ('todo','canceled');
ALTER TABLE tasks DROP CONSTRAINT task_status, DROP CONSTRAINT tasks_project_id_id_key,
    ADD CONSTRAINT tasks_status_check CHECK (status IN ('backlog','inprogress','done')),
    DROP COLUMN description, DROP COLUMN priority, DROP COLUMN start_date,
    DROP COLUMN target_date, DROP COLUMN position;
