import {
	type UseQueryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { CreateTrackRequest, Track } from "#/lib/types";
import { apiFetch } from "./client";
import { queryKeys } from "./query-keys";

// Query functions
export async function fetchTracks(workspaceId: string): Promise<Track[]> {
	return apiFetch<Track[]>(`/ws/${workspaceId}/track`);
}

// Hook: list tracks for a workspace
export function useTracksQuery(
	workspaceId: string | null | undefined,
	options?: Omit<UseQueryOptions<Track[], Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.tracks.list(workspaceId || ""),
		queryFn: () => {
			if (!workspaceId) throw new Error("Workspace ID is required");
			return fetchTracks(workspaceId);
		},
		enabled: Boolean(workspaceId),
		staleTime: 1000 * 30,
		...options,
	});
}

// Mutations
export function useStartTrackMutation(workspaceId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: CreateTrackRequest) =>
			apiFetch<Track>(`/ws/${workspaceId}/track`, {
				method: "POST",
				body: JSON.stringify(data),
			}),
		onSuccess: (newTrack) => {
			queryClient.invalidateQueries({
				queryKey: queryKeys.tracks.list(workspaceId),
			});
			queryClient.setQueryData<Track[]>(
				queryKeys.tracks.list(workspaceId),
				(old) => (old ? [newTrack, ...old] : [newTrack]),
			);
		},
	});
}

export function useStopTrackMutation(workspaceId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (trackId: string) =>
			apiFetch<Track>(`/ws/${workspaceId}/track/${trackId}/stop`, {
				method: "POST",
			}),
		onSuccess: (updated) => {
			queryClient.invalidateQueries({
				queryKey: queryKeys.tracks.list(workspaceId),
			});
			queryClient.setQueryData<Track[]>(
				queryKeys.tracks.list(workspaceId),
				(old) => old?.map((t) => (t.id === updated.id ? updated : t)),
			);
		},
	});
}

export function usePauseTrackMutation(workspaceId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (trackId: string) =>
			apiFetch<Track>(`/ws/${workspaceId}/track/${trackId}/pause`, {
				method: "POST",
			}),
		onSuccess: (updated) => {
			queryClient.invalidateQueries({
				queryKey: queryKeys.tracks.list(workspaceId),
			});
			queryClient.setQueryData<Track[]>(
				queryKeys.tracks.list(workspaceId),
				(old) => old?.map((t) => (t.id === updated.id ? updated : t)),
			);
		},
	});
}

export function useResumeTrackMutation(workspaceId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (trackId: string) =>
			apiFetch<Track>(`/ws/${workspaceId}/track/${trackId}/resume`, {
				method: "POST",
			}),
		onSuccess: (updated) => {
			queryClient.invalidateQueries({
				queryKey: queryKeys.tracks.list(workspaceId),
			});
			queryClient.setQueryData<Track[]>(
				queryKeys.tracks.list(workspaceId),
				(old) => old?.map((t) => (t.id === updated.id ? updated : t)),
			);
		},
	});
}
