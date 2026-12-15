import {
	type UseQueryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { LabelNameRequest, ProjectLabel, Task } from "#/lib/types";
import { ApiError, apiFetch } from "./client";
import { queryKeys } from "./query-keys";

function projectLabelsBasePath(workspaceId: string, projectId: string): string {
	return `/ws/${encodeURIComponent(workspaceId)}/p/${encodeURIComponent(projectId)}/labels`;
}

export async function fetchLabels(
	workspaceId: string,
	projectId: string,
	signal?: AbortSignal,
): Promise<ProjectLabel[]> {
	return apiFetch<ProjectLabel[]>(
		projectLabelsBasePath(workspaceId, projectId),
		{ signal },
	);
}

export function useLabelsQuery(
	workspaceId: string | null | undefined,
	projectId: string | null | undefined,
	options?: Omit<
		UseQueryOptions<ProjectLabel[], Error>,
		"queryKey" | "queryFn"
	>,
) {
	return useQuery({
		queryKey: queryKeys.labels.list(workspaceId || "", projectId || ""),
		queryFn: ({ signal }) => {
			if (!workspaceId || !projectId) {
				throw new Error("Workspace ID and Project ID are required");
			}
			return fetchLabels(workspaceId, projectId, signal);
		},
		enabled: Boolean(workspaceId && projectId),
		retry: (count, error) =>
			!(error instanceof ApiError && error.status < 500) && count < 2,
		staleTime: 1000 * 60 * 2,
		...options,
	});
}

export function useCreateLabelMutation(workspaceId: string, projectId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: LabelNameRequest) =>
			apiFetch<ProjectLabel>(projectLabelsBasePath(workspaceId, projectId), {
				method: "POST",
				body: JSON.stringify(data),
			}),
		onSuccess: (created) => {
			queryClient.setQueryData<ProjectLabel[]>(
				queryKeys.labels.list(workspaceId, projectId),
				(old) => (old ? [...old, created] : [created]),
			);
			void queryClient.invalidateQueries({
				queryKey: queryKeys.labels.list(workspaceId, projectId),
			});
		},
	});
}

export function useRenameLabelMutation(workspaceId: string, projectId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({
			labelId,
			data,
		}: {
			labelId: string;
			data: LabelNameRequest;
		}) =>
			apiFetch<ProjectLabel>(
				`${projectLabelsBasePath(workspaceId, projectId)}/${encodeURIComponent(labelId)}`,
				{
					method: "PATCH",
					body: JSON.stringify(data),
				},
			),
		onSuccess: (updated) => {
			queryClient.setQueryData<ProjectLabel[]>(
				queryKeys.labels.list(workspaceId, projectId),
				(old) =>
					old?.map((label) => (label.id === updated.id ? updated : label)),
			);
			void queryClient.invalidateQueries({
				queryKey: queryKeys.labels.list(workspaceId, projectId),
			});
		},
	});
}

export function useDeleteLabelMutation(workspaceId: string, projectId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (labelId: string) =>
			apiFetch<void>(
				`${projectLabelsBasePath(workspaceId, projectId)}/${encodeURIComponent(labelId)}`,
				{ method: "DELETE" },
			),
		onSuccess: (_, labelId) => {
			queryClient.setQueryData<ProjectLabel[]>(
				queryKeys.labels.list(workspaceId, projectId),
				(old) => old?.filter((label) => label.id !== labelId),
			);
			queryClient.setQueryData<Task[]>(
				queryKeys.tasks.list(workspaceId, projectId, false),
				(old) =>
					old?.map((task) =>
						task.label_ids.includes(labelId)
							? {
									...task,
									label_ids: task.label_ids.filter((id) => id !== labelId),
								}
							: task,
					),
			);
			void Promise.all([
				queryClient.invalidateQueries({
					queryKey: queryKeys.labels.list(workspaceId, projectId),
				}),
				queryClient.invalidateQueries({
					queryKey: queryKeys.tasks.list(workspaceId, projectId, false),
				}),
			]);
		},
	});
}
