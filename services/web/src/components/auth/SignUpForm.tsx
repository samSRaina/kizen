import { type FormEvent, useState } from "react";
import { authClient } from "#/lib/auth-client";

interface SignUpFormProps {
	onSuccess: () => void | Promise<void>;
}

function toSyntheticEmail(username: string): string {
	const local = Array.from(username.toLowerCase(), (ch) =>
		/[a-z0-9_-]/.test(ch) ? ch : `_${ch.charCodeAt(0).toString(16)}_`,
	).join("");
	return `${local || "user"}@users.invalid`;
}

export function SignUpForm({ onSuccess }: SignUpFormProps) {
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isSubmitting) return;

		setError(null);
		setIsSubmitting(true);
		const trimmed = username.trim();

		try {
			const { error: authError } = await authClient.signUp.email({
				username: trimmed,
				name: trimmed,
				email: toSyntheticEmail(trimmed),
				password,
			});
			if (authError) {
				setError(authError.message || "Unable to create account.");
				return;
			}
			await onSuccess();
		} catch (err) {
			setError(
				err instanceof Error ? err.message : "Unable to create account.",
			);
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
					<label htmlFor="sign-up-username">Username</label>
				</div>
				<p id="sign-up-username-hint">
					3-30 characters: letters, numbers, underscores, or dots.
				</p>
				<input
					id="sign-up-username"
					name="username"
					type="text"
					value={username}
					onChange={(event) => setUsername(event.target.value)}
					aria-describedby="sign-up-username-hint"
					autoComplete="username"
					autoCorrect="off"
					autoCapitalize="none"
					spellCheck={false}
					enterKeyHint="next"
					minLength={3}
					maxLength={30}
					pattern="[A-Za-z0-9_.]+"
					required
				/>
			</div>

			<div>
				<div>
					<label htmlFor="sign-up-password">Password</label>
				</div>
				<p id="sign-up-password-hint">At least 8 characters.</p>
				<input
					id="sign-up-password"
					name="password"
					type="password"
					value={password}
					onChange={(event) => setPassword(event.target.value)}
					aria-describedby="sign-up-password-hint"
					autoComplete="new-password"
					enterKeyHint="done"
					minLength={8}
					maxLength={128}
					required
				/>
			</div>

			<button type="submit" aria-busy={isSubmitting}>
				{isSubmitting ? "Creating account..." : "Create account"}
			</button>
		</form>
	);
}
