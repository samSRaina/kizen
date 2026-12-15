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

// GetProject (/ws/{workspaceID}/p/{projectID}) is deferred in the backend router,
// so derive a single project directly from the workspace project collection.
export async function fetchProject(
	workspaceId: string,
	projectId: string,
	signal?: AbortSignal,
): Promise<Project> {
	const projects = await fetchProjects(workspaceId, signal);
	const found = projects.find((project) => project.id === projectId);
	if (!found) {
		throw new ApiError(404, "Project not found.");
	}
	return found;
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
	const queryClient = useQueryClient();

	return useQuery({
		queryKey: queryKeys.projects.detail(workspaceId || "", projectId || ""),
		queryFn: async ({ signal }) => {
			if (!workspaceId || !projectId) {
				throw new Error("Workspace ID and Project ID are required");
			}
			const listKey = queryKeys.projects.list(workspaceId);
			const cachedProjects =
				queryClient.getQueryData<Project[]>(listKey) ??
				(await queryClient.fetchQuery<Project[]>({
					queryKey: listKey,
					queryFn: () => fetchProjects(workspaceId, signal),
					staleTime: 1000 * 60 * 2,
				})) ??
				[];
			const found = cachedProjects.find((project) => project.id === projectId);
			if (!found) {
				throw new ApiError(404, "Project not found.");
			}
			return found;
		},
		initialData: () => {
			if (!workspaceId || !projectId) return undefined;
			return queryClient
				.getQueryData<Project[]>(queryKeys.projects.list(workspaceId))
				?.find((project) => project.id === projectId);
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
			queryClient.setQueryData<Project>(
				queryKeys.projects.detail(workspaceId, newProject.id),
				newProject,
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
		mutationFn: (
			input: string | { projectId: string; confirmedStintId?: string },
		) => {
			const projectId = typeof input === "string" ? input : input.projectId;
			const confirmedStintId =
				typeof input === "string" ? undefined : input.confirmedStintId;
			const params = confirmedStintId
				? `?confirmed_stint_id=${encodeURIComponent(confirmedStintId)}`
				: "";
			return apiFetch<void>(
				`/ws/${encodeURIComponent(workspaceId)}/p/${encodeURIComponent(projectId)}/archive${params}`,
				{
					method: "POST",
				},
			);
		},
		onSuccess: (_, input) => {
			const projectId = typeof input === "string" ? input : input.projectId;
			queryClient.removeQueries({
				queryKey: queryKeys.projects.detail(workspaceId, projectId),
			});
			queryClient.setQueryData<Project[]>(
				queryKeys.projects.list(workspaceId),
				(old) => old?.filter((p) => p.id !== projectId),
			);
			void Promise.all([
				queryClient.invalidateQueries({
					queryKey: queryKeys.projects.list(workspaceId),
				}),
				queryClient.invalidateQueries({
					queryKey: queryKeys.board.state(),
				}),
			]);
		},
	});
}
