import {
	type UseQueryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type {
	CreateTaskRequest,
	ReorderTaskRequest,
	Task,
	UpdateTaskRequest,
} from "#/lib/types";
import { apiFetch } from "./client";
import { queryKeys } from "./query-keys";

// Query functions
export async function fetchTasks(
	workspaceId: string,
	projectId: string,
): Promise<Task[]> {
	return apiFetch<Task[]>(`/ws/${workspaceId}/p/${projectId}/tasks`);
}

// Hook: list tasks for a project
export function useTasksQuery(
	workspaceId: string | null | undefined,
	projectId: string | null | undefined,
	options?: Omit<UseQueryOptions<Task[], Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.tasks.list(workspaceId || "", projectId || ""),
		queryFn: () => {
			if (!workspaceId || !projectId) {
				throw new Error("Workspace ID and Project ID are required");
			}
			return fetchTasks(workspaceId, projectId);
		},
		enabled: Boolean(workspaceId && projectId),
		staleTime: 1000 * 30, // 30 seconds
		...options,
	});
}

// Mutations
export function useCreateTaskMutation(workspaceId: string, projectId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: CreateTaskRequest) =>
			apiFetch<Task>(`/ws/${workspaceId}/p/${projectId}/tasks`, {
				method: "POST",
				body: JSON.stringify(data),
			}),
		onSuccess: (newTask) => {
			queryClient.invalidateQueries({
				queryKey: queryKeys.tasks.list(workspaceId, projectId),
			});
			queryClient.setQueryData<Task[]>(
				queryKeys.tasks.list(workspaceId, projectId),
				(old) => (old ? [...old, newTask] : [newTask]),
			);
		},
	});
}

export function useUpdateTaskMutation(workspaceId: string, projectId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({
			identifier,
			data,
		}: {
			identifier: string;
			data: UpdateTaskRequest;
		}) =>
			apiFetch<Task>(`/ws/${workspaceId}/p/${projectId}/tasks/${identifier}`, {
				method: "PATCH",
				body: JSON.stringify(data),
			}),
		// Optimistic update of task in cache
		onMutate: async ({ identifier, data }) => {
			await queryClient.cancelQueries({
				queryKey: queryKeys.tasks.list(workspaceId, projectId),
			});

			const previousTasks = queryClient.getQueryData<Task[]>(
				queryKeys.tasks.list(workspaceId, projectId),
			);

			if (previousTasks) {
				const optimisticTasks = previousTasks.map((t) =>
					t.identifier === identifier
						? {
								...t,
								...data,
								updated_at: new Date().toISOString(),
							}
						: t,
				);
				queryClient.setQueryData<Task[]>(
					queryKeys.tasks.list(workspaceId, projectId),
					optimisticTasks,
				);
			}

			return { previousTasks };
		},
		onError: (_err, _variables, context) => {
			if (context?.previousTasks) {
				queryClient.setQueryData<Task[]>(
					queryKeys.tasks.list(workspaceId, projectId),
					context.previousTasks,
				);
			}
		},
		onSettled: () => {
			queryClient.invalidateQueries({
				queryKey: queryKeys.tasks.list(workspaceId, projectId),
			});
		},
	});
}

export function useReorderTaskMutation(workspaceId: string, projectId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({
			taskId,
			data,
		}: {
			taskId: string;
			data: ReorderTaskRequest;
		}) =>
			apiFetch<Task>(
				`/ws/${workspaceId}/p/${projectId}/tasks/${taskId}/reorder`,
				{
					method: "PATCH",
					body: JSON.stringify(data),
				},
			),
		onSettled: () => {
			queryClient.invalidateQueries({
				queryKey: queryKeys.tasks.list(workspaceId, projectId),
			});
		},
	});
}
