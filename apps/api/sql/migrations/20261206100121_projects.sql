-- +goose Up
CREATE TABLE projects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name text NOT NULL CHECK (name ~ '[^[:space:]]'),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX projects_workspace_created_idx ON projects (workspace_id, created_at DESC, id DESC);

-- +goose Down
DROP TABLE projects;
