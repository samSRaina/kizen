import {
	type UseQueryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { type AuthSession, authQueryKeys } from "#/lib/auth-queries";
import type {
	CreateWorkspaceRequest,
	UpdateWorkspaceRequest,
	Workspace,
} from "#/lib/types";
import { ApiError, apiFetch } from "./client";
import { queryKeys } from "./query-keys";

function workspacePath(id: string): string {
	return `/ws/${encodeURIComponent(id)}`;
}

// Query functions
export async function fetchWorkspaces(
	archived = false,
	signal?: AbortSignal,
): Promise<Workspace[]> {
	const query = archived ? "?archived=true" : "";
	return apiFetch<Workspace[]>(`/ws${query}`, { signal });
}

export async function fetchWorkspace(
	id: string,
	signal?: AbortSignal,
): Promise<Workspace> {
	return apiFetch<Workspace>(workspacePath(id), { signal });
}

// Hook: list workspaces (active by default, or archived only)
export function useWorkspacesQuery(
	archived = false,
	options?: Omit<UseQueryOptions<Workspace[], Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.workspaces.list(archived),
		queryFn: ({ signal }) => fetchWorkspaces(archived, signal),
		retry: (count, error) =>
			!(error instanceof ApiError && error.status < 500) && count < 2,
		staleTime: 1000 * 60 * 2,
		...options,
	});
}

// Hook: single workspace details (reads active or archived)
export function useWorkspaceQuery(
	id: string | null | undefined,
	options?: Omit<UseQueryOptions<Workspace, Error>, "queryKey" | "queryFn">,
) {
	const queryClient = useQueryClient();

	return useQuery({
		queryKey: queryKeys.workspaces.detail(id || ""),
		queryFn: ({ signal }) => {
			if (!id) throw new Error("Workspace ID is required");
			return fetchWorkspace(id, signal);
		},
		initialData: () => {
			if (!id) return undefined;
			for (const archived of [false, true]) {
				const match = queryClient
					.getQueryData<Workspace[]>(queryKeys.workspaces.list(archived))
					?.find((ws) => ws.id === id);
				if (match) return match;
			}
			return undefined;
		},
		enabled: Boolean(id),
		retry: (count, error) =>
			!(error instanceof ApiError && error.status < 500) && count < 2,
		staleTime: 1000 * 60 * 2,
		...options,
	});
}

// Mutations
export function useCreateWorkspaceMutation() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: CreateWorkspaceRequest) =>
			apiFetch<Workspace>("/ws", {
				method: "POST",
				body: JSON.stringify(data),
			}),
		onSuccess: (newWs) => {
			const session = queryClient.getQueryData<AuthSession | null>(
				authQueryKeys.session(),
			);
			if (session?.user.id !== newWs.owner_id) return;
			queryClient.setQueryData(queryKeys.workspaces.detail(newWs.id), newWs);
			queryClient.setQueryData<Workspace[]>(
				queryKeys.workspaces.list(false),
				(old) => (old ? [newWs, ...old] : [newWs]),
			);
			void queryClient.invalidateQueries({
				queryKey: queryKeys.workspaces.lists(),
			});
		},
	});
}

export function useUpdateWorkspaceMutation(id: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: UpdateWorkspaceRequest) =>
			apiFetch<Workspace>(workspacePath(id), {
				method: "PATCH",
				body: JSON.stringify(data),
			}),
		onSuccess: (updated) => {
			queryClient.setQueryData(queryKeys.workspaces.detail(id), updated);
			queryClient.setQueryData<Workspace[]>(
				queryKeys.workspaces.list(false),
				(old) => old?.map((ws) => (ws.id === updated.id ? updated : ws)),
			);
			void queryClient.invalidateQueries({
				queryKey: queryKeys.workspaces.lists(),
			});
		},
	});
}

export function useArchiveWorkspaceMutation() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (
			input: string | { workspaceId: string; confirmedStintId?: string },
		) => {
			const workspaceId = typeof input === "string" ? input : input.workspaceId;
			const confirmedStintId =
				typeof input === "string" ? undefined : input.confirmedStintId;
			const params = confirmedStintId
				? `?confirmed_stint_id=${encodeURIComponent(confirmedStintId)}`
				: "";
			return apiFetch<void>(`${workspacePath(workspaceId)}/archive${params}`, {
				method: "POST",
			});
		},
		onSuccess: (_, input) => {
			const workspaceId = typeof input === "string" ? input : input.workspaceId;
			queryClient.setQueryData<Workspace[]>(
				queryKeys.workspaces.list(false),
				(old) => old?.filter((ws) => ws.id !== workspaceId),
			);
			void Promise.all([
				queryClient.invalidateQueries({
					queryKey: queryKeys.workspaces.detail(workspaceId),
				}),
				queryClient.invalidateQueries({
					queryKey: queryKeys.workspaces.lists(),
				}),
				queryClient.invalidateQueries({
					queryKey: queryKeys.projects.lists(workspaceId),
				}),
				queryClient.invalidateQueries({
					queryKey: queryKeys.tasks.lists(),
				}),
				queryClient.invalidateQueries({
					queryKey: queryKeys.board.state(),
				}),
			]);
		},
	});
}

export function useRestoreWorkspaceMutation() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (workspaceId: string) =>
			apiFetch<void>(`${workspacePath(workspaceId)}/restore`, {
				method: "POST",
			}),
		onSuccess: (_, workspaceId) => {
			queryClient.setQueryData<Workspace[]>(
				queryKeys.workspaces.list(true),
				(old) => old?.filter((ws) => ws.id !== workspaceId),
			);
			void Promise.all([
				queryClient.invalidateQueries({
					queryKey: queryKeys.workspaces.detail(workspaceId),
				}),
				queryClient.invalidateQueries({
					queryKey: queryKeys.workspaces.lists(),
				}),
				queryClient.invalidateQueries({
					queryKey: queryKeys.projects.lists(workspaceId),
				}),
				queryClient.invalidateQueries({
					queryKey: queryKeys.tasks.lists(),
				}),
				queryClient.invalidateQueries({
					queryKey: queryKeys.board.state(),
				}),
			]);
		},
	});
}
