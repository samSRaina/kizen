import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { AppShell } from "#/components/layout/app-shell";
import { getCachedAuthToken, setCachedAuthToken } from "#/lib/api/client";
import { getSessionFn } from "#/lib/auth-session";

export const Route = createFileRoute("/_authenticated")({
	beforeLoad: async ({ location }) => {
		const session = await getSessionFn();
		if (!session) {
			throw redirect({
				to: "/sign-in",
				search: {
					redirect: location.href,
				},
			});
		}

		if (typeof window !== "undefined" && !getCachedAuthToken()) {
			try {
				const { authClient } = await import("#/lib/auth-client");
				const tokenRes = await authClient.token();
				if (tokenRes.data?.token) {
					setCachedAuthToken(tokenRes.data.token);
				}
			} catch {
				// ignore storage access errors
			}
		}

		return { session };
	},
	component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
	return (
		<AppShell>
			<Outlet />
		</AppShell>
	);
}
