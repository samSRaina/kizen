import { queryOptions, useQuery } from "@tanstack/react-query";
import { createIsomorphicFn, createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { authClient } from "#/lib/auth-client";
import { getAuthServerUrl } from "#/lib/auth-server";

export type AuthSession = typeof authClient.$Infer.Session;

export const getServerSession = createServerFn({ method: "GET" }).handler(
	async (): Promise<AuthSession | null> => {
		const cookie = getRequestHeader("cookie");
		if (!cookie) {
			return null;
		}

		try {
			const response = await fetch(
				`${getAuthServerUrl()}/api/auth/get-session`,
				{
					headers: { cookie },
				},
			);
			if (!response.ok) {
				return null;
			}
			const data = (await response.json()) as AuthSession | null;
			return data?.user ? data : null;
		} catch {
			return null;
		}
	},
);

const fetchSession = createIsomorphicFn()
	.server((): Promise<AuthSession | null> => getServerSession())
	.client(async (): Promise<AuthSession | null> => {
		const { data, error } = await authClient.getSession();
		if (error) {
			return null;
		}
		return data?.user ? data : null;
	});

export const authQueryKeys = {
	all: ["auth"] as const,
	session: () => ["auth", "session"] as const,
};

export function sessionQueryOptions() {
	return queryOptions({
		queryKey: authQueryKeys.session(),
		queryFn: () => fetchSession(),
		staleTime: 60_000,
	});
}

export function useSessionQuery() {
	return useQuery(sessionQueryOptions());
}
