import { createFileRoute, redirect } from "@tanstack/react-router";
import { AuthPortal } from "#/components/auth-portal";
import { sessionQueryOptions } from "#/lib/auth-queries";

interface AuthSearch {
	error?: string;
}

export const Route = createFileRoute("/sign-in")({
	validateSearch: (search: Record<string, unknown>): AuthSearch => ({
		error: typeof search.error === "string" ? search.error : undefined,
	}),
	beforeLoad: async ({ context }) => {
		const session = await context.queryClient.ensureQueryData(
			sessionQueryOptions(),
		);
		if (session?.user) {
			throw redirect({ to: "/" });
		}
	},
	head: () => ({
		meta: [{ title: "Sign In" }],
	}),
	component: SignInRoute,
});

function SignInRoute() {
	const { error } = Route.useSearch();
	return <AuthPortal mode="sign-in" initialError={error} />;
}
