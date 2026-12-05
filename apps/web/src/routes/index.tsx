import { createFileRoute } from "@tanstack/react-router";
import BetterAuthHeader from "#/integrations/better-auth/header-user";
import { sessionQueryOptions } from "#/lib/auth-queries";

export const Route = createFileRoute("/")({
	loader: ({ context }) =>
		context.queryClient.ensureQueryData(sessionQueryOptions()),
	component: Home,
});

function Home() {
	return (
		<div className="home-shell">
			<header className="home-header">
				<span className="home-brand">dev-0.x</span>
				<BetterAuthHeader />
			</header>
			<main className="home-main">
				<h1 className="home-title">Welcome to TanStack Start</h1>
				<p className="home-subtitle">
					Edit <code className="home-code">src/routes/index.tsx</code> to get
					started.
				</p>
			</main>
		</div>
	);
}
