import {
	type UseQueryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type {
	CreateProjectRequest,
	Project,
	UpdateProjectRequest,
} from "#/lib/types";
import { ApiError, apiFetch } from "./client";
import { queryKeys } from "./query-keys";

function projectPath(workspaceId: string, projectId: string): string {
	return `/ws/${encodeURIComponent(workspaceId)}/p/${encodeURIComponent(projectId)}`;
}

export async function fetchProjects(
	workspaceId: string,
	archived = false,
	signal?: AbortSignal,
): Promise<Project[]> {
	const query = archived ? "?archived=true" : "";
	return apiFetch<Project[]>(
		`/ws/${encodeURIComponent(workspaceId)}/p${query}`,
		{ signal },
	);
}

export async function fetchProject(
	workspaceId: string,
	projectId: string,
	signal?: AbortSignal,
): Promise<Project> {
	return apiFetch<Project>(projectPath(workspaceId, projectId), { signal });
}

export function useProjectsQuery(
	workspaceId: string | null | undefined,
	archived = false,
	options?: Omit<UseQueryOptions<Project[], Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.projects.list(workspaceId || "", archived),
		queryFn: ({ signal }) => {
			if (!workspaceId) throw new Error("Workspace ID is required");
			return fetchProjects(workspaceId, archived, signal);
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
		queryFn: ({ signal }) => {
			if (!workspaceId || !projectId) {
				throw new Error("Workspace ID and Project ID are required");
			}
			return fetchProject(workspaceId, projectId, signal);
		},
		initialData: () => {
			if (!workspaceId || !projectId) return undefined;
			for (const archived of [false, true]) {
				const match = queryClient
					.getQueryData<Project[]>(
						queryKeys.projects.list(workspaceId, archived),
					)
					?.find((project) => project.id === projectId);
				if (match) return match;
			}
			return undefined;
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
				queryKeys.projects.list(workspaceId, false),
				(old) => (old ? [newProject, ...old] : [newProject]),
			);
			queryClient.setQueryData<Project>(
				queryKeys.projects.detail(workspaceId, newProject.id),
				newProject,
			);
			void queryClient.invalidateQueries({
				queryKey: queryKeys.projects.lists(workspaceId),
			});
		},
	});
}

export function useUpdateProjectMutation(
	workspaceId: string,
	projectId: string,
) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: UpdateProjectRequest) =>
			apiFetch<Project>(projectPath(workspaceId, projectId), {
				method: "PATCH",
				body: JSON.stringify(data),
			}),
		onSuccess: (updated) => {
			queryClient.setQueryData<Project>(
				queryKeys.projects.detail(workspaceId, projectId),
				updated,
			);
			queryClient.setQueryData<Project[]>(
				queryKeys.projects.list(workspaceId, false),
				(old) =>
					old?.map((project) =>
						project.id === updated.id ? updated : project,
					),
			);
			void queryClient.invalidateQueries({
				queryKey: queryKeys.projects.lists(workspaceId),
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
				`${projectPath(workspaceId, projectId)}/archive${params}`,
				{ method: "POST" },
			);
		},
		onSuccess: (_, input) => {
			const projectId = typeof input === "string" ? input : input.projectId;
			queryClient.setQueryData<Project[]>(
				queryKeys.projects.list(workspaceId, false),
				(old) => old?.filter((p) => p.id !== projectId),
			);
			void Promise.all([
				queryClient.invalidateQueries({
					queryKey: queryKeys.projects.detail(workspaceId, projectId),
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

export function useRestoreProjectMutation(workspaceId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (projectId: string) =>
			apiFetch<void>(`${projectPath(workspaceId, projectId)}/restore`, {
				method: "POST",
			}),
		onSuccess: (_, projectId) => {
			queryClient.setQueryData<Project[]>(
				queryKeys.projects.list(workspaceId, true),
				(old) => old?.filter((p) => p.id !== projectId),
			);
			void Promise.all([
				queryClient.invalidateQueries({
					queryKey: queryKeys.projects.detail(workspaceId, projectId),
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
