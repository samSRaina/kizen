-- +goose Up
CREATE TABLE tasks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title text NOT NULL CHECK (title ~ '[^[:space:]]'),
    status text NOT NULL DEFAULT 'backlog' CHECK (status IN ('backlog', 'inprogress', 'done')),
    created_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

CREATE INDEX tasks_project_created_idx ON tasks (project_id, created_at DESC, id DESC);

-- +goose Down
DROP TABLE tasks;
