import {
	createFileRoute,
	Link,
	redirect,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { AuthLayout } from "#/components/auth/AuthLayout";
import { SignInForm } from "#/components/auth/SignInForm";
import { getSessionFn, sanitizeRedirectPath } from "#/lib/auth-session";

interface AuthSearch {
	redirect?: string;
}

export const Route = createFileRoute("/sign-in")({
	validateSearch: (search: Record<string, unknown>): AuthSearch => ({
		redirect:
			typeof search.redirect === "string"
				? sanitizeRedirectPath(search.redirect)
				: undefined,
	}),
	beforeLoad: async ({ search }) => {
		const session = await getSessionFn();
		if (session) {
			throw redirect({
				href: sanitizeRedirectPath(search.redirect),
			});
		}
	},
	component: SignInPage,
});

function SignInPage() {
	const { redirect: redirectParam } = Route.useSearch();
	const redirectTo = sanitizeRedirectPath(redirectParam);
	const navigate = useNavigate();
	const router = useRouter();

	return (
		<AuthLayout
			title="Sign in"
			footer={
				<p>
					Don&apos;t have an account?{" "}
					<Link
						to="/sign-up"
						search={redirectParam ? { redirect: redirectTo } : undefined}
					>
						Create an account
					</Link>
				</p>
			}
		>
			<SignInForm
				onSuccess={async () => {
					await router.invalidate();
					await navigate({ href: redirectTo });
				}}
			/>
		</AuthLayout>
	);
}
