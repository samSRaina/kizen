import { useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { queryKeys } from "#/lib/api/query-keys";
import { authClient } from "#/lib/auth-client";
import { authQueryKeys, useSessionQuery } from "#/lib/auth-queries";

export default function BetterAuthHeader() {
	const queryClient = useQueryClient();
	const router = useRouter();
	const { data: session, isPending } = useSessionQuery();
	const [isSigningOut, setIsSigningOut] = useState(false);

	async function handleSignOut() {
		if (isSigningOut) {
			return;
		}
		setIsSigningOut(true);
		try {
			const result = await authClient.signOut();
			if (result.error) return;
			await Promise.all([
				queryClient.cancelQueries({ queryKey: authQueryKeys.session() }),
				queryClient.cancelQueries({ queryKey: queryKeys.workspaces.all }),
			]);
			queryClient.setQueryData(authQueryKeys.session(), null);
			queryClient.removeQueries({ queryKey: queryKeys.workspaces.all });
			await router.invalidate();
		} finally {
			setIsSigningOut(false);
		}
	}

	if (isPending) {
		return <div className="header-auth-skeleton" />;
	}

	if (session?.user) {
		return (
			<div className="header-auth-user">
				{session.user.image ? (
					<img
						src={session.user.image}
						alt={session.user.name || "User avatar"}
						className="header-auth-avatar"
					/>
				) : (
					<div className="header-auth-avatar-fallback">
						<span className="header-auth-avatar-initial">
							{session.user.name?.charAt(0).toUpperCase() || "U"}
						</span>
					</div>
				)}
				<span className="header-auth-name">{session.user.name}</span>
				<button
					type="button"
					onClick={() => void handleSignOut()}
					disabled={isSigningOut}
					className="header-auth-signout-btn"
				>
					{isSigningOut ? "Signing out..." : "Sign out"}
				</button>
			</div>
		);
	}

	return (
		<div className="header-auth-actions">
			<Link to="/sign-in" className="header-auth-link-secondary">
				Sign In
			</Link>
			<Link to="/sign-up" className="header-auth-link-primary">
				Sign Up
			</Link>
		</div>
	);
}
