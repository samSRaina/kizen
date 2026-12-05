-- +goose Up
CREATE TABLE workspaces (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id text NOT NULL CHECK (owner_id <> ''),
    name text NOT NULL CHECK (name ~ '[^[:space:]]'),
    description text,
    default_hourly_rate integer NOT NULL CHECK (default_hourly_rate >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX workspaces_owner_created_idx
    ON workspaces (owner_id, created_at DESC, id DESC);

-- +goose Down
DROP TABLE workspaces;
