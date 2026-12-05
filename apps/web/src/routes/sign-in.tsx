import { createFileRoute, redirect } from "@tanstack/react-router";
import { AuthPortal } from "#/components/auth-portal";
import { sessionQueryOptions } from "#/lib/auth-queries";
import { validateAuthSearch } from "#/lib/auth-redirect";

export const Route = createFileRoute("/sign-in")({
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
		meta: [{ title: "Sign In" }],
	}),
	component: SignInRoute,
});

function SignInRoute() {
	const { error, redirect: returnTo } = Route.useSearch();
	return <AuthPortal mode="sign-in" initialError={error} returnTo={returnTo} />;
}
