import {
	type UseQueryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { CreateProjectRequest, Project } from "#/lib/types";
import { ApiError, apiFetch } from "./client";
import { queryKeys } from "./query-keys";

export async function fetchProjects(
	workspaceId: string,
	signal?: AbortSignal,
): Promise<Project[]> {
	return apiFetch<Project[]>(`/ws/${encodeURIComponent(workspaceId)}/p`, {
		signal,
	});
}

export async function fetchProject(
	workspaceId: string,
	projectId: string,
	signal?: AbortSignal,
): Promise<Project> {
	return apiFetch<Project>(
		`/ws/${encodeURIComponent(workspaceId)}/p/${encodeURIComponent(projectId)}`,
		{ signal },
	);
}

export function useProjectsQuery(
	workspaceId: string | null | undefined,
	options?: Omit<UseQueryOptions<Project[], Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.projects.list(workspaceId || ""),
		queryFn: ({ signal }) => {
			if (!workspaceId) throw new Error("Workspace ID is required");
			return fetchProjects(workspaceId, signal);
		},
		enabled: Boolean(workspaceId),
		retry: (count, error) =>
			!(error instanceof ApiError && error.status < 500) && count < 2,
		staleTime: 1000 * 60 * 2,
		...options,
	});
}

export function useProjectQuery(
	workspaceId: string | null | undefined,
	projectId: string | null | undefined,
	options?: Omit<UseQueryOptions<Project, Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.projects.detail(workspaceId || "", projectId || ""),
		queryFn: ({ signal }) => {
			if (!workspaceId || !projectId) {
				throw new Error("Workspace ID and Project ID are required");
			}
			return fetchProject(workspaceId, projectId, signal);
		},
		enabled: Boolean(workspaceId && projectId),
		retry: (count, error) =>
			!(error instanceof ApiError && error.status < 500) && count < 2,
		staleTime: 1000 * 60 * 2,
		...options,
	});
}

export function useCreateProjectMutation(workspaceId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: CreateProjectRequest) =>
			apiFetch<Project>(`/ws/${encodeURIComponent(workspaceId)}/p`, {
				method: "POST",
				body: JSON.stringify(data),
			}),
		onSuccess: (newProject) => {
			queryClient.setQueryData<Project[]>(
				queryKeys.projects.list(workspaceId),
				(old) => (old ? [...old, newProject] : [newProject]),
			);
			void queryClient.invalidateQueries({
				queryKey: queryKeys.projects.list(workspaceId),
			});
		},
	});
}

export function useArchiveProjectMutation(workspaceId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (projectId: string) =>
			apiFetch<void>(
				`/ws/${encodeURIComponent(workspaceId)}/p/${encodeURIComponent(projectId)}/archive`,
				{
					method: "POST",
				},
			),
		onSuccess: (_, projectId) => {
			queryClient.removeQueries({
				queryKey: queryKeys.projects.detail(workspaceId, projectId),
			});
			queryClient.setQueryData<Project[]>(
				queryKeys.projects.list(workspaceId),
				(old) => old?.filter((p) => p.id !== projectId),
			);
			void queryClient.invalidateQueries({
				queryKey: queryKeys.projects.list(workspaceId),
			});
		},
	});
}
