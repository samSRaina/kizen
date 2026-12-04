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
import { apiFetch } from "./client";
import { queryKeys } from "./query-keys";

// Query functions
export async function fetchProjects(workspaceId: string): Promise<Project[]> {
	return apiFetch<Project[]>(`/ws/${workspaceId}/p`);
}

export async function fetchProject(
	workspaceId: string,
	projectId: string,
): Promise<Project> {
	return apiFetch<Project>(`/ws/${workspaceId}/p/${projectId}`);
}

// Hook: list projects for a workspace
export function useProjectsQuery(
	workspaceId: string | null | undefined,
	options?: Omit<UseQueryOptions<Project[], Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.projects.list(workspaceId || ""),
		queryFn: () => {
			if (!workspaceId) throw new Error("Workspace ID is required");
			return fetchProjects(workspaceId);
		},
		enabled: Boolean(workspaceId),
		staleTime: 1000 * 60 * 2,
		...options,
	});
}

// Hook: single project details
export function useProjectQuery(
	workspaceId: string | null | undefined,
	projectId: string | null | undefined,
	options?: Omit<UseQueryOptions<Project, Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.projects.detail(workspaceId || "", projectId || ""),
		queryFn: () => {
			if (!workspaceId || !projectId) {
				throw new Error("Workspace ID and Project ID are required");
			}
			return fetchProject(workspaceId, projectId);
		},
		enabled: Boolean(workspaceId && projectId),
		staleTime: 1000 * 60 * 2,
		...options,
	});
}

// Mutations
export function useCreateProjectMutation(workspaceId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: CreateProjectRequest) =>
			apiFetch<Project>(`/ws/${workspaceId}/p`, {
				method: "POST",
				body: JSON.stringify(data),
			}),
		onSuccess: (newProject) => {
			queryClient.invalidateQueries({
				queryKey: queryKeys.projects.list(workspaceId),
			});
			queryClient.setQueryData<Project[]>(
				queryKeys.projects.list(workspaceId),
				(old) => (old ? [...old, newProject] : [newProject]),
			);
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
			apiFetch<Project>(`/ws/${workspaceId}/p/${projectId}`, {
				method: "PATCH",
				body: JSON.stringify(data),
			}),
		// Optimistic update of project details in cache
		onMutate: async (newData) => {
			await queryClient.cancelQueries({
				queryKey: queryKeys.projects.detail(workspaceId, projectId),
			});

			const previousProject = queryClient.getQueryData<Project>(
				queryKeys.projects.detail(workspaceId, projectId),
			);

			if (previousProject) {
				const optimisticProject: Project = {
					...previousProject,
					...newData,
					updated_at: new Date().toISOString(),
				};
				queryClient.setQueryData<Project>(
					queryKeys.projects.detail(workspaceId, projectId),
					optimisticProject,
				);
			}

			return { previousProject };
		},
		onError: (_err, _newData, context) => {
			if (context?.previousProject) {
				queryClient.setQueryData<Project>(
					queryKeys.projects.detail(workspaceId, projectId),
					context.previousProject,
				);
			}
		},
		onSettled: () => {
			queryClient.invalidateQueries({
				queryKey: queryKeys.projects.detail(workspaceId, projectId),
			});
			queryClient.invalidateQueries({
				queryKey: queryKeys.projects.list(workspaceId),
			});
		},
	});
}

export function useDeleteProjectMutation(workspaceId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (projectId: string) =>
			apiFetch<void>(`/ws/${workspaceId}/p/${projectId}`, {
				method: "DELETE",
			}),
		onSuccess: (_, projectId) => {
			queryClient.removeQueries({
				queryKey: queryKeys.projects.detail(workspaceId, projectId),
			});
			queryClient.setQueryData<Project[]>(
				queryKeys.projects.list(workspaceId),
				(old) => old?.filter((p) => p.id !== projectId),
			);
			queryClient.invalidateQueries({
				queryKey: queryKeys.projects.list(workspaceId),
			});
		},
	});
}
