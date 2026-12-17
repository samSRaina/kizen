-- +goose Up
ALTER TABLE stints
    ADD COLUMN project_id uuid REFERENCES projects(id),
    ADD COLUMN source text NOT NULL DEFAULT 'automatic',
    ADD COLUMN description text,
    ADD COLUMN created_at timestamptz,
    ALTER COLUMN task_id DROP NOT NULL,
    ALTER COLUMN last_seen DROP NOT NULL;

UPDATE stints s SET project_id=t.project_id, created_at=s.started_at
FROM tasks t WHERE t.id=s.task_id;

ALTER TABLE stints
    ALTER COLUMN project_id SET NOT NULL,
    ALTER COLUMN created_at SET NOT NULL,
    ALTER COLUMN created_at SET DEFAULT clock_timestamp(),
    ADD FOREIGN KEY(project_id,task_id) REFERENCES tasks(project_id,id),
    ADD CONSTRAINT stint_source CHECK (
        (source='automatic' AND last_seen IS NOT NULL) OR
        (source='manual' AND last_seen IS NULL AND ended_at IS NOT NULL AND ended_at>started_at)
    );
CREATE INDEX stint_project_time ON stints(project_id,started_at);
CREATE INDEX stint_owner_time ON stints(owner_id,started_at);

CREATE TABLE stint_revisions (
    stint_id uuid NOT NULL REFERENCES stints(id),
    revision bigint NOT NULL CHECK (revision>0),
    started_at timestamptz NOT NULL,
    ended_at timestamptz NOT NULL,
    excluded boolean NOT NULL,
    reason text NOT NULL CHECK (btrim(reason)<>''),
    changed_by text NOT NULL,
    changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY(stint_id,revision),
    CHECK (ended_at>started_at OR (excluded AND ended_at=started_at))
);

CREATE VIEW effective_stints AS
SELECT s.id,s.owner_id,s.project_id,s.task_id,s.source,s.description,s.created_at,s.started_at AS original_start,s.ended_at AS original_end,
    COALESCE(r.started_at,s.started_at) AS started_at,
    COALESCE(r.ended_at,s.ended_at) AS ended_at,
    COALESCE(r.revision,0::bigint) AS revision,
    COALESCE(r.excluded,false) AS excluded
FROM stints s LEFT JOIN LATERAL (
    SELECT * FROM stint_revisions WHERE stint_id=s.id ORDER BY revision DESC LIMIT 1
) r ON true;

-- +goose Down
-- Refuse a lossy rollback once entries use the new model.
-- +goose StatementBegin
DO $$ BEGIN
    IF EXISTS (SELECT FROM stint_revisions) OR EXISTS (SELECT FROM stints WHERE task_id IS NULL OR source='manual') THEN
        RAISE EXCEPTION 'Cannot roll back while manual entries, project timers or revisions exist';
    END IF;
END $$;
-- +goose StatementEnd
DROP VIEW effective_stints;
DROP TABLE stint_revisions;
DROP INDEX stint_owner_time,stint_project_time;
ALTER TABLE stints DROP CONSTRAINT stint_source,
    DROP COLUMN project_id, DROP COLUMN source, DROP COLUMN description, DROP COLUMN created_at,
    ALTER COLUMN task_id SET NOT NULL, ALTER COLUMN last_seen SET NOT NULL;
