/**
 * Domain-shaped query keys factory pattern
 */

export const queryKeys = {
	auth: {
		all: ["auth"] as const,
		session: () => [...queryKeys.auth.all, "session"] as const,
		token: () => [...queryKeys.auth.all, "token"] as const,
	},
	board: {
		all: ["board"] as const,
		state: () => [...queryKeys.board.all, "state"] as const,
	},
	workspaces: {
		all: ["workspaces"] as const,
		list: (archived = false) =>
			[...queryKeys.workspaces.all, "list", { archived }] as const,
		lists: () => [...queryKeys.workspaces.all, "list"] as const,
		detail: (id: string) =>
			[...queryKeys.workspaces.all, "detail", id] as const,
	},
	projects: {
		all: ["projects"] as const,
		list: (workspaceId: string, archived = false) =>
			[...queryKeys.projects.all, "list", workspaceId, { archived }] as const,
		lists: (workspaceId?: string) =>
			workspaceId
				? ([...queryKeys.projects.all, "list", workspaceId] as const)
				: ([...queryKeys.projects.all, "list"] as const),
		detail: (workspaceId: string, projectId: string) =>
			[
				...queryKeys.projects.all,
				"detail",
				{ workspaceId, projectId },
			] as const,
	},
	tasks: {
		all: ["tasks"] as const,
		list: (workspaceId: string, projectId: string, deleted = false) =>
			[
				...queryKeys.tasks.all,
				"list",
				{ workspaceId, projectId, deleted },
			] as const,
		lists: () => [...queryKeys.tasks.all, "list"] as const,
		detail: (workspaceId: string, projectId: string, id: string) =>
			[
				...queryKeys.tasks.all,
				"detail",
				{ workspaceId, projectId, id },
			] as const,
	},
	labels: {
		all: ["labels"] as const,
		list: (workspaceId: string, projectId: string) =>
			[...queryKeys.labels.all, "list", { workspaceId, projectId }] as const,
	},
	stints: {
		all: ["stints"] as const,
		lists: () => [...queryKeys.stints.all, "list"] as const,
		list: (
			workspaceId: string,
			projectId: string,
			from: string,
			until: string,
			includeExcluded = false,
		) =>
			[
				...queryKeys.stints.all,
				"list",
				{ workspaceId, projectId, from, until, includeExcluded },
			] as const,
		detail: (workspaceId: string, projectId: string, stintId: string) =>
			[
				...queryKeys.stints.all,
				"detail",
				{ workspaceId, projectId, stintId },
			] as const,
		revisions: (workspaceId: string, projectId: string, stintId: string) =>
			[
				...queryKeys.stints.all,
				"revisions",
				{ workspaceId, projectId, stintId },
			] as const,
	},
	tracks: {
		all: ["tracks"] as const,
		list: (workspaceId: string) =>
			[...queryKeys.tracks.all, "list", { workspaceId }] as const,
		lists: () => [...queryKeys.tracks.all, "list"] as const,
		active: (workspaceId: string) =>
			[...queryKeys.tracks.all, "active", { workspaceId }] as const,
	},
};
