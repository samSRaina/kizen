-- +goose Up
ALTER TABLE workspaces ADD COLUMN archived_at timestamptz;

-- +goose Down
ALTER TABLE workspaces DROP COLUMN archived_at;
