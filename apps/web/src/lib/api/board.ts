import {
	type UseQueryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { BoardState } from "#/lib/types";
import { ApiError, apiFetch } from "./client";
import { queryKeys } from "./query-keys";

export async function fetchBoardState(
	signal?: AbortSignal,
): Promise<BoardState> {
	return apiFetch<BoardState>("/board", { signal });
}

export function useBoardQuery(
	options?: Omit<UseQueryOptions<BoardState, Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: queryKeys.board.state(),
		queryFn: ({ signal }) => fetchBoardState(signal),
		retry: (count, error) =>
			!(error instanceof ApiError && error.status < 500) && count < 2,
		staleTime: 1000 * 15,
		...options,
	});
}

export function useHeartbeatStintMutation() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (stintId: string) =>
			apiFetch<void>(`/board/${encodeURIComponent(stintId)}/heartbeat`, {
				method: "POST",
			}),
		onError: (error) => {
			// If stint expired or conflicted (404/409), refresh board & task lists
			if (
				error instanceof ApiError &&
				(error.status === 404 || error.status === 409)
			) {
				void Promise.all([
					queryClient.invalidateQueries({ queryKey: queryKeys.board.state() }),
					queryClient.invalidateQueries({ queryKey: queryKeys.tasks.lists() }),
					queryClient.invalidateQueries({ queryKey: queryKeys.stints.lists() }),
				]);
			}
		},
	});
}

export function useStopStintMutation() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (stintId: string) =>
			apiFetch<void>(`/board/${encodeURIComponent(stintId)}/stop`, {
				method: "POST",
			}),
		onSettled: () => {
			void Promise.all([
				queryClient.invalidateQueries({ queryKey: queryKeys.board.state() }),
				queryClient.invalidateQueries({ queryKey: queryKeys.tasks.lists() }),
				queryClient.invalidateQueries({ queryKey: queryKeys.stints.lists() }),
			]);
		},
	});
}
