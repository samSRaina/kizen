import { QueryClient } from "@tanstack/react-query";
import { isRetryableError } from "#/lib/api";

export function getContext() {
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: {
				staleTime: 30_000,
				gcTime: 5 * 60_000,
				refetchOnWindowFocus: true,
				retry: (failureCount, error) =>
					failureCount < 2 && isRetryableError(error),
			},
			mutations: {
				retry: false,
			},
		},
	});

	return {
		queryClient,
	};
}

export default function TanstackQueryProvider() {}
