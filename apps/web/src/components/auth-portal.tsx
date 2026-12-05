import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { MagneticAscii } from "#/components/magnetic-ascii";
import { authClient } from "#/lib/auth-client";

export type AuthPortalMode = "sign-in" | "sign-up";

interface AuthPortalProps {
	mode: AuthPortalMode;
	initialError?: string;
	returnTo?: string;
}

const PORTAL_COPY: Record<
	AuthPortalMode,
	{
		title: string;
		subtitle: string;
		ctaLabel: string;
		pendingLabel: string;
		switchPrompt: string;
		switchLabel: string;
		switchTo: "/sign-in" | "/sign-up";
	}
> = {
	"sign-in": {
		title: "Sign in",
		subtitle: "Connect with your GitHub account:",
		ctaLabel: "Sign In with GitHub",
		pendingLabel: "Redirecting to GitHub...",
		switchPrompt: "Don't have an account?",
		switchLabel: "Sign Up",
		switchTo: "/sign-up",
	},
	"sign-up": {
		title: "Create an account",
		subtitle: "Get started with your GitHub account:",
		ctaLabel: "Sign Up with GitHub",
		pendingLabel: "Redirecting to GitHub...",
		switchPrompt: "Already have an account?",
		switchLabel: "Sign In",
		switchTo: "/sign-in",
	},
};

const ARROW_LEFT_ICON = (
	<svg
		aria-hidden="true"
		className="auth-home-icon"
		viewBox="0 0 16 16"
		fill="none"
		stroke="currentColor"
		strokeWidth="1.75"
		strokeLinecap="round"
		strokeLinejoin="round"
	>
		<path d="M12.5 8H3.5" />
		<path d="M7.5 4L3.5 8L7.5 12" />
	</svg>
);

const GITHUB_ICON = (
	<svg
		aria-hidden="true"
		className="auth-github-icon"
		viewBox="0 0 24 24"
		fill="currentColor"
	>
		<path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
	</svg>
);

const SPINNER_ICON = (
	<svg
		aria-hidden="true"
		className="auth-spinner-icon"
		viewBox="0 0 24 24"
		fill="none"
	>
		<circle
			className="auth-spinner-track"
			cx="12"
			cy="12"
			r="10"
			stroke="currentColor"
			strokeWidth="3"
		/>
		<path
			className="auth-spinner-head"
			fill="currentColor"
			d="M4 12a8 8 0 0 1 8-8V1.5C6.2 1.5 1.5 6.2 1.5 12H4Z"
		/>
	</svg>
);

export function AuthPortal({ mode, initialError, returnTo }: AuthPortalProps) {
	const [isPending, setIsPending] = useState(false);
	const [errorMessage, setErrorMessage] = useState<string | null>(
		initialError ?? null,
	);

	const copy = PORTAL_COPY[mode];

	async function handleGitHubAuth() {
		if (isPending) {
			return;
		}
		setIsPending(true);
		setErrorMessage(null);

		try {
			const origin = window.location.origin;
			const errorCallback = new URL(`/${mode}`, origin);
			if (returnTo) errorCallback.searchParams.set("redirect", returnTo);
			const result = await authClient.signIn.social({
				provider: "github",
				callbackURL: new URL(returnTo ?? "/", origin).href,
				errorCallbackURL: errorCallback.href,
			});

			if (result?.error) {
				setErrorMessage(
					result.error.message ??
						"Unable to start GitHub authentication. Please try again.",
				);
				setIsPending(false);
			}
		} catch (error) {
			setErrorMessage(
				error instanceof Error
					? error.message
					: "Unable to connect to the authentication server.",
			);
			setIsPending(false);
		}
	}

	return (
		<div className="auth-shell">
			<MagneticAscii className="auth-sidebar" />

			<div className="auth-pane">
				<header className="auth-topbar">
					<Link to="/" className="auth-home-link">
						{ARROW_LEFT_ICON}
						<span>Home</span>
					</Link>
				</header>

				<main className="auth-center">
					<div className="auth-card">
						<h1 className="auth-title">{copy.title}</h1>
						<p className="auth-subtitle">{copy.subtitle}</p>

						<button
							type="button"
							onClick={() => void handleGitHubAuth()}
							disabled={isPending}
							aria-busy={isPending}
							className="auth-github-btn"
						>
							{isPending ? SPINNER_ICON : GITHUB_ICON}
							<span>{isPending ? copy.pendingLabel : copy.ctaLabel}</span>
						</button>

						{errorMessage ? (
							<div role="alert" className="auth-error">
								{errorMessage}
							</div>
						) : null}

						<p className="auth-switch">
							{copy.switchPrompt}{" "}
							<Link
								to={copy.switchTo}
								search={{ redirect: returnTo }}
								className="auth-switch-link"
							>
								{copy.switchLabel}
							</Link>
							.
						</p>
					</div>
				</main>
			</div>
		</div>
	);
}
