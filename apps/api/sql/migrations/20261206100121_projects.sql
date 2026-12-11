-- +goose Up
CREATE TABLE projects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name text NOT NULL CHECK (name ~ '[^[:space:]]'),
    description text,
    created_at timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz
);

CREATE INDEX projects_workspace_created_idx ON projects (workspace_id, created_at DESC, id DESC);

-- +goose Down
DROP TABLE projects;
