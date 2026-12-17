import {
	type UseQueryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type {
	CreateManualStintRequest,
	ReviseStintRequest,
	StartProjectStintRequest,
	Stint,
	StintRevision,
} from "#/lib/types";
import { ApiError, apiFetch } from "./client";
import { queryKeys } from "./query-keys";

function projectStintsBasePath(workspaceId: string, projectId: string): string {
	return `/ws/${encodeURIComponent(workspaceId)}/p/${encodeURIComponent(projectId)}/stints`;
}

export interface StintListParams {
	from: string;
	until: string;
	includeExcluded?: boolean;
}

export async function fetchStints(
	workspaceId: string,
	projectId: string,
	params: StintListParams,
	signal?: AbortSignal,
): Promise<Stint[]> {
	const search = new URLSearchParams({
		from: params.from,
		until: params.until,
	});
	if (params.includeExcluded) {
		search.set("include_excluded", "true");
	}
	return apiFetch<Stint[]>(
		`${projectStintsBasePath(workspaceId, projectId)}?${search.toString()}`,
		{ signal },
	);
}

export async function fetchStint(
	workspaceId: string,
	projectId: string,
	stintId: string,
	signal?: AbortSignal,
): Promise<Stint> {
	return apiFetch<Stint>(
		`${projectStintsBasePath(workspaceId, projectId)}/${encodeURIComponent(stintId)}`,
		{ signal },
	);
}

export async function fetchStintRevisions(
	workspaceId: string,
	projectId: string,
	stintId: string,
	signal?: AbortSignal,
): Promise<StintRevision[]> {
	return apiFetch<StintRevision[]>(
		`${projectStintsBasePath(workspaceId, projectId)}/${encodeURIComponent(stintId)}/revisions`,
		{ signal },
	);
}

export function useStintsQuery(
	workspaceId: string | null | undefined,
	projectId: string | null | undefined,
	params: StintListParams,
	options?: Omit<UseQueryOptions<Stint[], Error>, "queryKey" | "queryFn">,
) {
	const includeExcluded = Boolean(params.includeExcluded);
	return useQuery({
		queryKey: queryKeys.stints.list(
			workspaceId || "",
			projectId || "",
			params.from,
			params.until,
			includeExcluded,
		),
		queryFn: ({ signal }) => {
			if (!workspaceId || !projectId) {
				throw new Error("Workspace ID and Project ID are required");
			}
			return fetchStints(
				workspaceId,
				projectId,
				{ ...params, includeExcluded },
				signal,
			);
		},
		enabled: Boolean(workspaceId && projectId && params.from && params.until),
		retry: (count, error) =>
			!(error instanceof ApiError && error.status < 500) && count < 2,
		staleTime: 1000 * 30,
		...options,
	});
}

export function useStintQuery(
	workspaceId: string | null | undefined,
	projectId: string | null | undefined,
	stintId: string | null | undefined,
	options?: Omit<UseQueryOptions<Stint, Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.stints.detail(
			workspaceId || "",
			projectId || "",
			stintId || "",
		),
		queryFn: ({ signal }) => {
			if (!workspaceId || !projectId || !stintId) {
				throw new Error("Workspace, project, and stint IDs are required");
			}
			return fetchStint(workspaceId, projectId, stintId, signal);
		},
		enabled: Boolean(workspaceId && projectId && stintId),
		retry: (count, error) =>
			!(error instanceof ApiError && error.status < 500) && count < 2,
		staleTime: 1000 * 30,
		...options,
	});
}

export function useStintRevisionsQuery(
	workspaceId: string | null | undefined,
	projectId: string | null | undefined,
	stintId: string | null | undefined,
	options?: Omit<
		UseQueryOptions<StintRevision[], Error>,
		"queryKey" | "queryFn"
	>,
) {
	return useQuery({
		queryKey: queryKeys.stints.revisions(
			workspaceId || "",
			projectId || "",
			stintId || "",
		),
		queryFn: ({ signal }) => {
			if (!workspaceId || !projectId || !stintId) {
				throw new Error("Workspace, project, and stint IDs are required");
			}
			return fetchStintRevisions(workspaceId, projectId, stintId, signal);
		},
		enabled: Boolean(workspaceId && projectId && stintId),
		retry: (count, error) =>
			!(error instanceof ApiError && error.status < 500) && count < 2,
		staleTime: 1000 * 30,
		...options,
	});
}

export function useCreateManualStintMutation(
	workspaceId: string,
	projectId: string,
) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: CreateManualStintRequest) =>
			apiFetch<Stint>(projectStintsBasePath(workspaceId, projectId), {
				method: "POST",
				body: JSON.stringify(data),
			}),
		onSuccess: (created) => {
			queryClient.setQueryData(
				queryKeys.stints.detail(workspaceId, projectId, created.id),
				created,
			);
			void queryClient.invalidateQueries({
				queryKey: queryKeys.stints.lists(),
			});
		},
	});
}

export function useStartProjectStintMutation(
	workspaceId: string,
	projectId: string,
) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: StartProjectStintRequest) =>
			apiFetch<Stint>(
				`${projectStintsBasePath(workspaceId, projectId)}/start`,
				{
					method: "POST",
					body: JSON.stringify(data),
				},
			),
		onSuccess: (started) => {
			queryClient.setQueryData(
				queryKeys.stints.detail(workspaceId, projectId, started.id),
				started,
			);
			void Promise.all([
				queryClient.invalidateQueries({
					queryKey: queryKeys.board.state(),
				}),
				queryClient.invalidateQueries({
					queryKey: queryKeys.tasks.lists(),
				}),
				queryClient.invalidateQueries({
					queryKey: queryKeys.stints.lists(),
				}),
			]);
		},
		onError: (error) => {
			if (error instanceof ApiError && error.status === 409) {
				void Promise.all([
					queryClient.invalidateQueries({
						queryKey: queryKeys.board.state(),
					}),
					queryClient.invalidateQueries({
						queryKey: queryKeys.tasks.lists(),
					}),
				]);
			}
		},
	});
}

export function useReviseStintMutation(
	workspaceId: string,
	projectId: string,
	stintId: string,
) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: ReviseStintRequest) =>
			apiFetch<Stint>(
				`${projectStintsBasePath(workspaceId, projectId)}/${encodeURIComponent(stintId)}/revisions`,
				{
					method: "POST",
					body: JSON.stringify(data),
				},
			),
		onSuccess: (updated) => {
			queryClient.setQueryData(
				queryKeys.stints.detail(workspaceId, projectId, stintId),
				updated,
			);
			void Promise.all([
				queryClient.invalidateQueries({
					queryKey: queryKeys.stints.lists(),
				}),
				queryClient.invalidateQueries({
					queryKey: queryKeys.stints.revisions(workspaceId, projectId, stintId),
				}),
			]);
		},
		onError: (error) => {
			if (error instanceof ApiError && error.status === 409) {
				void Promise.all([
					queryClient.invalidateQueries({
						queryKey: queryKeys.stints.detail(workspaceId, projectId, stintId),
					}),
					queryClient.invalidateQueries({
						queryKey: queryKeys.stints.revisions(
							workspaceId,
							projectId,
							stintId,
						),
					}),
				]);
			}
		},
	});
}
