import type { QueryClient, QueryKey } from "@tanstack/react-query";

/**
 * Creates domain-scoped, hierarchical query keys for targeted invalidation.
 * Example:
 *   const projectKeys = defineDomainKeys("projects");
 *   // colocated in src/lib/queries/projects.ts with queryOptions(...)
 */
export function defineDomainKeys<const TDomain extends string>(
	domain: TDomain,
) {
	return {
		all: [domain] as const,
		lists: () => [domain, "list"] as const,
		list: <TParams extends Record<string, unknown>>(params?: TParams) =>
			params
				? ([domain, "list", params] as const)
				: ([domain, "list"] as const),
		details: () => [domain, "detail"] as const,
		detail: (id: string | number) => [domain, "detail", id] as const,
	};
}

export interface OptimisticHandlersConfig<TData, TVariables> {
	queryClient: QueryClient;
	queryKey: QueryKey;
	updater: (current: TData | undefined, variables: TVariables) => TData;
	invalidateKeys?: readonly QueryKey[];
}

export function createOptimisticHandlers<TData, TVariables>({
	queryClient,
	queryKey,
	updater,
	invalidateKeys,
}: OptimisticHandlersConfig<TData, TVariables>) {
	return {
		onMutate: async (variables: TVariables) => {
			await queryClient.cancelQueries({ queryKey });
			const previous = queryClient.getQueryData<TData>(queryKey);
			queryClient.setQueryData<TData>(queryKey, (current) =>
				updater(current, variables),
			);
			return { previous };
		},
		onError: (
			_error: unknown,
			_variables: TVariables,
			context: { previous: TData | undefined } | undefined,
		) => {
			if (context) {
				queryClient.setQueryData<TData>(queryKey, context.previous);
			}
		},
		onSettled: async () => {
			const keys = invalidateKeys ?? [queryKey];
			await Promise.all(
				keys.map((key) => queryClient.invalidateQueries({ queryKey: key })),
			);
		},
	};
}
