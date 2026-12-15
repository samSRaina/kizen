import {
	type UseQueryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type {
	BoardState,
	CreateTaskRequest,
	Task,
	TaskStatus,
	UpdateTaskDetailsRequest,
} from "#/lib/types";
import { fetchBoardState } from "./board";
import { ApiError, apiFetch } from "./client";
import { queryKeys } from "./query-keys";

function projectTasksBasePath(workspaceId: string, projectId: string): string {
	return `/ws/${encodeURIComponent(workspaceId)}/p/${encodeURIComponent(projectId)}/tasks`;
}

export function sortTasksByPosition(tasks: Task[]): Task[] {
	return [...tasks].sort((a, b) => a.position - b.position);
}

export async function fetchTasks(
	workspaceId: string,
	projectId: string,
	deleted = false,
	signal?: AbortSignal,
): Promise<Task[]> {
	const query = deleted ? "?deleted=true" : "";
	const result = await apiFetch<Task[]>(
		`${projectTasksBasePath(workspaceId, projectId)}${query}`,
		{ signal },
	);
	return sortTasksByPosition(result);
}

export async function fetchTask(
	workspaceId: string,
	projectId: string,
	taskId: string,
	signal?: AbortSignal,
): Promise<Task> {
	return apiFetch<Task>(
		`${projectTasksBasePath(workspaceId, projectId)}/${encodeURIComponent(taskId)}`,
		{ signal },
	);
}

export function useTasksQuery(
	workspaceId: string | null | undefined,
	projectId: string | null | undefined,
	deleted = false,
	options?: Omit<UseQueryOptions<Task[], Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.tasks.list(workspaceId || "", projectId || "", deleted),
		queryFn: ({ signal }) => {
			if (!workspaceId || !projectId) {
				throw new Error("Workspace ID and Project ID are required");
			}
			return fetchTasks(workspaceId, projectId, deleted, signal);
		},
		enabled: Boolean(workspaceId && projectId),
		retry: (count, error) =>
			!(error instanceof ApiError && error.status < 500) && count < 2,
		staleTime: 1000 * 30,
		...options,
	});
}

export function useCreateTaskMutation(workspaceId: string, projectId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: CreateTaskRequest) =>
			apiFetch<Task>(projectTasksBasePath(workspaceId, projectId), {
				method: "POST",
				body: JSON.stringify(data),
			}),
		onSuccess: (newTask) => {
			// If created in-progress, another owner task may have returned to todo atomically.
			queryClient.setQueryData<Task[]>(
				queryKeys.tasks.list(workspaceId, projectId, false),
				(old) => (old ? sortTasksByPosition([...old, newTask]) : [newTask]),
			);
			void Promise.all([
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

export function useUpdateTaskDetailsMutation(
	workspaceId: string,
	projectId: string,
) {
	const queryClient = useQueryClient();
	const activeListKey = queryKeys.tasks.list(workspaceId, projectId, false);

	return useMutation({
		mutationFn: ({
			taskId,
			data,
		}: {
			taskId: string;
			data: UpdateTaskDetailsRequest;
		}) =>
			apiFetch<Task>(
				`${projectTasksBasePath(workspaceId, projectId)}/${encodeURIComponent(taskId)}`,
				{
					method: "PATCH",
					body: JSON.stringify(data),
				},
			),
		onMutate: async ({ taskId, data }) => {
			await queryClient.cancelQueries({ queryKey: activeListKey });
			const previousTasks = queryClient.getQueryData<Task[]>(activeListKey);

			if (previousTasks) {
				queryClient.setQueryData<Task[]>(
					activeListKey,
					previousTasks.map((t) =>
						t.id === taskId
							? {
									...t,
									...(data.title !== undefined ? { title: data.title } : {}),
									...(data.description !== undefined
										? { description: data.description }
										: {}),
									...(data.priority !== undefined
										? { priority: data.priority }
										: {}),
									...(data.start_date !== undefined
										? { start_date: data.start_date }
										: {}),
									...(data.target_date !== undefined
										? { target_date: data.target_date }
										: {}),
									...(data.label_ids !== undefined
										? { label_ids: data.label_ids }
										: {}),
								}
							: t,
					),
				);
			}

			return { previousTasks };
		},
		onError: (_err, _vars, context) => {
			if (context?.previousTasks) {
				queryClient.setQueryData<Task[]>(activeListKey, context.previousTasks);
			}
		},
		onSuccess: (updated) => {
			queryClient.setQueryData<Task[]>(activeListKey, (old) =>
				old?.map((t) => (t.id === updated.id ? updated : t)),
			);
		},
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: activeListKey });
		},
	});
}

export interface MoveTaskVariables {
	taskId: string;
	status: TaskStatus;
	beforeTaskId?: string;
	operationId?: string;
	optimisticTasks?: Task[];
}

export function useMoveTaskMutation(workspaceId: string, projectId: string) {
	const queryClient = useQueryClient();
	const activeListKey = queryKeys.tasks.list(workspaceId, projectId, false);

	return useMutation({
		mutationFn: async ({
			taskId,
			status,
			beforeTaskId,
			operationId,
		}: MoveTaskVariables) => {
			const cachedBoard = queryClient.getQueryData<BoardState>(
				queryKeys.board.state(),
			);
			const board =
				cachedBoard ??
				(await queryClient.fetchQuery<BoardState>({
					queryKey: queryKeys.board.state(),
					queryFn: ({ signal }) => fetchBoardState(signal),
				}));
			if (!board) {
				throw new ApiError(503, "Board state unavailable.");
			}

			const payload: {
				status: TaskStatus;
				before_task_id?: string;
				operation_id: string;
				expected_revision: number;
			} = {
				status,
				operation_id: operationId ?? crypto.randomUUID(),
				expected_revision: board.revision,
			};
			if (beforeTaskId) {
				payload.before_task_id = beforeTaskId;
			}

			await apiFetch<void>(
				`${projectTasksBasePath(workspaceId, projectId)}/${encodeURIComponent(taskId)}/move`,
				{
					method: "POST",
					body: JSON.stringify(payload),
				},
			);
		},
		onMutate: async ({ optimisticTasks }) => {
			await queryClient.cancelQueries({ queryKey: activeListKey });
			const previousTasks = queryClient.getQueryData<Task[]>(activeListKey);
			if (optimisticTasks) {
				queryClient.setQueryData<Task[]>(activeListKey, optimisticTasks);
			}
			return { previousTasks };
		},
		onError: (_err, _vars, context) => {
			if (context?.previousTasks) {
				queryClient.setQueryData<Task[]>(activeListKey, context.previousTasks);
			}
		},
		onSettled: () => {
			void Promise.all([
				queryClient.invalidateQueries({ queryKey: queryKeys.tasks.lists() }),
				queryClient.invalidateQueries({ queryKey: queryKeys.board.state() }),
			]);
		},
	});
}

export function useDeleteTaskMutation(workspaceId: string, projectId: string) {
	const queryClient = useQueryClient();
	const activeListKey = queryKeys.tasks.list(workspaceId, projectId, false);
	const deletedListKey = queryKeys.tasks.list(workspaceId, projectId, true);

	return useMutation({
		mutationFn: (taskId: string) =>
			apiFetch<void>(
				`${projectTasksBasePath(workspaceId, projectId)}/${encodeURIComponent(taskId)}`,
				{ method: "DELETE" },
			),
		onSuccess: (_, taskId) => {
			queryClient.setQueryData<Task[]>(activeListKey, (old) =>
				old?.filter((t) => t.id !== taskId),
			);
			void Promise.all([
				queryClient.invalidateQueries({ queryKey: activeListKey }),
				queryClient.invalidateQueries({ queryKey: deletedListKey }),
				queryClient.invalidateQueries({ queryKey: queryKeys.board.state() }),
			]);
		},
	});
}

export function useRestoreTaskMutation(workspaceId: string, projectId: string) {
	const queryClient = useQueryClient();
	const activeListKey = queryKeys.tasks.list(workspaceId, projectId, false);
	const deletedListKey = queryKeys.tasks.list(workspaceId, projectId, true);

	return useMutation({
		mutationFn: (taskId: string) =>
			apiFetch<Task>(
				`${projectTasksBasePath(workspaceId, projectId)}/${encodeURIComponent(taskId)}/restore`,
				{ method: "POST" },
			),
		onSuccess: (restored) => {
			queryClient.setQueryData<Task[]>(deletedListKey, (old) =>
				old?.filter((t) => t.id !== restored.id),
			);
			queryClient.setQueryData<Task[]>(activeListKey, (old) =>
				old ? sortTasksByPosition([...old, restored]) : [restored],
			);
			void Promise.all([
				queryClient.invalidateQueries({ queryKey: activeListKey }),
				queryClient.invalidateQueries({ queryKey: deletedListKey }),
				queryClient.invalidateQueries({ queryKey: queryKeys.board.state() }),
			]);
		},
	});
}
