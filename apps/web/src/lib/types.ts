/**
 * Domain types for Kizen.
 * Core API types are derived directly from api/openapi-spec/openapi.yaml
 * via `bun run types:generate` (see ./api/schema.d.ts).
 */

import type { components } from "#/lib/api/schema";

export type UUID = components["schemas"]["UUID"];
export type ProblemDetails = components["schemas"]["ProblemDetails"];

export type Workspace = components["schemas"]["Workspace"];
export type CreateWorkspaceRequest = components["schemas"]["CreateWorkspace"];
export type UpdateWorkspaceRequest = components["schemas"]["UpdateWorkspace"];

export type Project = components["schemas"]["Project"];
export type CreateProjectRequest = components["schemas"]["CreateProject"];
export type UpdateProjectRequest = components["schemas"]["UpdateProject"];

export type TaskStatus = components["schemas"]["TaskStatus"];
export type TaskPriority = components["schemas"]["TaskPriority"];

export type Task = Omit<components["schemas"]["Task"], "priority"> & {
	priority: TaskPriority | null;
};

export type CreateTaskRequest = Omit<
	components["schemas"]["CreateTask"],
	"status" | "description" | "priority"
> & {
	status?: TaskStatus;
	description?: string;
	priority?: TaskPriority | null;
};

export type UpdateTaskDetailsRequest = Omit<
	components["schemas"]["UpdateTaskDetails"],
	"priority"
> & {
	priority?: TaskPriority | null;
};

export type ProjectLabel = components["schemas"]["ProjectLabel"];
export type LabelNameRequest = components["schemas"]["LabelName"];
export type MoveTaskRequest = components["schemas"]["MoveTask"];
export type BoardState = components["schemas"]["BoardState"];

export type Stint = components["schemas"]["Stint"];
export type StintSource = Stint["source"];
export type StintRevision = components["schemas"]["StintRevision"];
export type CreateManualStintRequest =
	components["schemas"]["CreateManualStint"];
export type StartProjectStintRequest =
	components["schemas"]["StartProjectStint"];
export type ReviseStintRequest = components["schemas"]["ReviseStint"];

// ---------------------------------------------------------------------------
// Legacy UI-only types for routes/endpoints not yet present in OpenAPI
// (kept isolated so unmounted Tracking views continue type-checking).
// ---------------------------------------------------------------------------

export type TimerState = "running" | "paused" | "stopped";

export interface Track {
	id: string;
	workspace_id: string;
	ticket_id?: string | null;
	description?: string | null;
	started_at: string;
	ended_at?: string | null;
	duration_seconds?: number | null;
	billable: boolean;
	hourly_rate: number;
	is_manual?: boolean;
	timer_state: TimerState;
	created_at: string;
	updated_at: string;
}

export interface CreateTrackRequest {
	ticket_id?: string | null;
	description?: string | null;
	started_at?: string;
	ended_at?: string | null;
	duration_seconds?: number | null;
	billable?: boolean;
	hourly_rate?: number;
	is_manual?: boolean;
}
