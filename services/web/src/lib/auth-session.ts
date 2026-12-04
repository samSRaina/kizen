import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";

export interface AuthSession {
	user: {
		id: string;
		name: string;
		email: string;
		username: string | null;
		displayUsername: string | null;
	};
}

export function sanitizeRedirectPath(value: unknown): string {
	if (typeof value !== "string") {
		return "/";
	}

	const trimmed = value.trim();
	if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
		return "/";
	}

	return trimmed;
}

export const getSessionFn = createServerFn({ method: "GET" }).handler(
	async (): Promise<AuthSession | null> => {
		const rawAuthUrl = process.env.AUTH_INTERNAL_URL;
		if (!rawAuthUrl) {
			throw new Error("AUTH_INTERNAL_URL environment variable is required");
		}
		const authUrl = rawAuthUrl.replace(/\/$/, "");

		const headers = getRequestHeaders();
		const cookie = headers.get("cookie");
		if (!cookie) {
			return null;
		}

		const forwardHeaders: Record<string, string> = { cookie };
		for (const headerName of [
			"x-forwarded-proto",
			"x-forwarded-host",
			"x-forwarded-for",
			"user-agent",
		]) {
			const value = headers.get(headerName);
			if (value) {
				forwardHeaders[headerName] = value;
			}
		}

		try {
			const response = await fetch(`${authUrl}/api/auth/get-session`, {
				headers: forwardHeaders,
			});
			if (!response.ok) {
				return null;
			}

			const data = (await response.json()) as {
				user?: {
					id: string;
					name: string;
					email: string;
					username?: string | null;
					displayUsername?: string | null;
				};
			} | null;

			if (!data?.user) {
				return null;
			}

			return {
				user: {
					id: data.user.id,
					name: data.user.name,
					email: data.user.email,
					username: data.user.username ?? null,
					displayUsername: data.user.displayUsername ?? null,
				},
			};
		} catch {
			return null;
		}
	},
);
