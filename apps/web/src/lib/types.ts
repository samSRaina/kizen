/**
 * Core domain types for Kizen
 * Conforms strictly to contracts/openapi.yaml
 */

export interface Workspace {
	id: string;
	owner_id: string;
	name: string;
	default_hourly_rate: number;
	description?: string | null;
	category?: string;
	created_at: string;
	updated_at: string;
}

export interface CreateWorkspaceRequest {
	name: string;
	default_hourly_rate: number;
	description?: string | null;
}

export interface UpdateWorkspaceRequest {
	name?: string;
	default_hourly_rate?: number;
	description?: string | null;
}

export interface Project {
	id: string;
	workspace_id: string;
	name: string;
	ticket_id_prefix: string;
	settings: Record<string, unknown>;
	default_hourly_rate: number;
	description?: string | null;
	category?: string;
	created_at: string;
	updated_at: string;
}

export interface CreateProjectRequest {
	name: string;
	ticket_id_prefix?: string;
	default_hourly_rate?: number;
	description?: string | null;
	settings?: Record<string, unknown>;
}

export interface UpdateProjectRequest {
	name?: string;
	ticket_id_prefix?: string;
	default_hourly_rate?: number;
	description?: string | null;
	settings?: Record<string, unknown>;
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

// Alias Ticket to Task for backwards compatibility with existing UI components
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
