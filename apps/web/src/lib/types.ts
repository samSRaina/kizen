/**
 * Domain types for Kizen.
 * Core API types are generated directly from api/openapi-spec/openapi.yaml
 * via `bun run types:generate` (see ./api/schema.d.ts).
 */

import type { components } from "#/lib/api/schema";

export type UUID = components["schemas"]["UUID"];
export type ProblemDetails = components["schemas"]["ProblemDetails"];

export type Workspace = components["schemas"]["Workspace"];
export type CreateWorkspaceRequest = components["schemas"]["CreateWorkspace"];

export type Project = components["schemas"]["Project"];
export type CreateProjectRequest = components["schemas"]["CreateProject"];

export type ApiTaskStatus = components["schemas"]["TaskStatus"];
export type ApiTask = components["schemas"]["Task"];
export type CreateApiTaskRequest = components["schemas"]["CreateTask"];
export type SetTaskStatusRequest = components["schemas"]["SetTaskStatus"];

// ---------------------------------------------------------------------------
// Legacy UI-only types for routes/endpoints not yet present in OpenAPI
// (kept isolated so unmounted Kanban / Tracking views continue type-checking).
// ---------------------------------------------------------------------------

export interface UpdateWorkspaceRequest {
	name?: string;
	default_hourly_rate?: number;
	description?: string | null;
}

export type TaskStatus = "backlog" | "progress" | "paused" | "review" | "done";
export type TaskPriority =
	| "Critical"
	| "High"
	| "Medium"
	| "Low"
	| "Highest"
	| "Lowest";
export type TaskType = "feature" | "bug" | "task";

export interface Task {
	id: string;
	project_id: string;
	identifier: string;
	title: string;
	description?: string | null;
	type: TaskType;
	status: TaskStatus;
	priority: TaskPriority;
	position?: number;
	category?: string;
	tags?: string[];
	created_at: string;
	updated_at: string;
}

export type Ticket = Task;
export type TicketStatus = TaskStatus;
export type TicketPriority = TaskPriority;
export type TicketType = TaskType;

export interface CreateTaskRequest {
	title: string;
	type: TaskType;
	priority: TaskPriority;
	status?: TaskStatus;
	description?: string | null;
}

export interface UpdateTaskRequest {
	title?: string;
	description?: string | null;
	type?: TaskType;
	status?: TaskStatus;
	priority?: TaskPriority;
}

export interface ReorderTaskRequest {
	position: number;
}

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
