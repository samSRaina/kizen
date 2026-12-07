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

// Query functions
export async function fetchWorkspaces(
	signal?: AbortSignal,
): Promise<Workspace[]> {
	return apiFetch<Workspace[]>("/ws", { signal });
}

export async function fetchWorkspace(
	id: string,
	signal?: AbortSignal,
): Promise<Workspace> {
	return apiFetch<Workspace>(`/ws/${encodeURIComponent(id)}`, { signal });
}

// Hook: list all workspaces
export function useWorkspacesQuery(
	options?: Omit<UseQueryOptions<Workspace[], Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.workspaces.list(),
		queryFn: ({ signal }) => fetchWorkspaces(signal),
		retry: (count, error) =>
			!(error instanceof ApiError && error.status < 500) && count < 2,
		staleTime: 1000 * 60 * 2, // 2 minutes
		...options,
	});
}

// Hook: single workspace details
export function useWorkspaceQuery(
	id: string | null | undefined,
	options?: Omit<UseQueryOptions<Workspace, Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.workspaces.detail(id || ""),
		queryFn: ({ signal }) => {
			if (!id) throw new Error("Workspace ID is required");
			return fetchWorkspace(id, signal);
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
			void queryClient.invalidateQueries({
				queryKey: queryKeys.workspaces.list(),
			});
		},
	});
}

export function useUpdateWorkspaceMutation(id: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: UpdateWorkspaceRequest) =>
			apiFetch<Workspace>(`/ws/${id}`, {
				method: "PATCH",
				body: JSON.stringify(data),
			}),
		onSuccess: (updated) => {
			queryClient.invalidateQueries({
				queryKey: queryKeys.workspaces.list(),
			});
			queryClient.setQueryData(queryKeys.workspaces.detail(id), updated);
		},
	});
}

export function useDeleteWorkspaceMutation() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (id: string) =>
			apiFetch<void>(`/ws/${id}`, {
				method: "DELETE",
			}),
		onSuccess: (_, id) => {
			queryClient.invalidateQueries({
				queryKey: queryKeys.workspaces.list(),
			});
			queryClient.removeQueries({
				queryKey: queryKeys.workspaces.detail(id),
			});
		},
	});
}
