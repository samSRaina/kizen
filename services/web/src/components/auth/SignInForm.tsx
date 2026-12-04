import { type FormEvent, useState } from "react";
import { authClient } from "#/lib/auth-client";

interface SignInFormProps {
	onSuccess: () => void | Promise<void>;
}

export function SignInForm({ onSuccess }: SignInFormProps) {
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [rememberMe, setRememberMe] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isSubmitting) return;

		setError(null);
		setIsSubmitting(true);
		try {
			const { error: authError } = await authClient.signIn.username({
				username: username.trim(),
				password,
				rememberMe,
			});
			if (authError) {
				setError(authError.message || "Invalid username or password.");
				return;
			}
			await onSuccess();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to sign in.");
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<form
			onSubmit={(event) => {
				void handleSubmit(event);
			}}
		>
			{error ? <p role="alert">{error}</p> : null}

			<div>
				<div>
					<label htmlFor="sign-in-username">Username</label>
				</div>
				<input
					id="sign-in-username"
					name="username"
					type="text"
					value={username}
					onChange={(event) => setUsername(event.target.value)}
					autoComplete="username"
					autoCorrect="off"
					autoCapitalize="none"
					spellCheck={false}
					enterKeyHint="next"
					required
				/>
			</div>

			<div>
				<div>
					<label htmlFor="sign-in-password">Password</label>
				</div>
				<input
					id="sign-in-password"
					name="password"
					type="password"
					value={password}
					onChange={(event) => setPassword(event.target.value)}
					autoComplete="current-password"
					enterKeyHint="done"
					required
				/>
			</div>

			<div>
				<label>
					<input
						name="rememberMe"
						type="checkbox"
						checked={rememberMe}
						onChange={(event) => setRememberMe(event.target.checked)}
					/>{" "}
					Remember me
				</label>
			</div>

			<button type="submit" aria-busy={isSubmitting}>
				{isSubmitting ? "Signing in..." : "Sign in"}
			</button>
		</form>
	);
}
