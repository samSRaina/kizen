import { createFileRoute, redirect } from "@tanstack/react-router";
import { AuthPortal } from "#/components/auth-portal";
import { sessionQueryOptions } from "#/lib/auth-queries";
import { validateAuthSearch } from "#/lib/auth-redirect";

export const Route = createFileRoute("/sign-up")({
	validateSearch: validateAuthSearch,
	beforeLoad: async ({ context, search }) => {
		const session = await context.queryClient.ensureQueryData(
			sessionQueryOptions(),
		);
		if (session?.user) {
			throw redirect({ href: search.redirect ?? "/" });
		}
	},
	head: () => ({
		meta: [{ title: "Sign Up" }],
	}),
	component: SignUpRoute,
});

function SignUpRoute() {
	const { error, redirect: returnTo } = Route.useSearch();
	return <AuthPortal mode="sign-up" initialError={error} returnTo={returnTo} />;
}
