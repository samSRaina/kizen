import {
	type UseQueryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type {
	CreateWorkspaceRequest,
	UpdateWorkspaceRequest,
	Workspace,
} from "#/lib/types";
import { apiFetch } from "./client";
import { queryKeys } from "./query-keys";

// Query functions
export async function fetchWorkspaces(): Promise<Workspace[]> {
	return apiFetch<Workspace[]>("/ws");
}

export async function fetchWorkspace(id: string): Promise<Workspace> {
	return apiFetch<Workspace>(`/ws/${id}`);
}

// Hook: list all workspaces
export function useWorkspacesQuery(
	options?: Omit<UseQueryOptions<Workspace[], Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.workspaces.list(),
		queryFn: fetchWorkspaces,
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
		queryFn: () => {
			if (!id) throw new Error("Workspace ID is required");
			return fetchWorkspace(id);
		},
		enabled: Boolean(id),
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
			queryClient.invalidateQueries({
				queryKey: queryKeys.workspaces.list(),
			});
			queryClient.setQueryData<Workspace[]>(
				queryKeys.workspaces.list(),
				(old) => (old ? [newWs, ...old] : [newWs]),
			);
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
