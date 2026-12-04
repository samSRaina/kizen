/**
 * Unified API Client for Kizen conforming to contracts/openapi.yaml
 */

export class ApiError extends Error {
	constructor(
		public status: number,
		public statusText: string,
		public data: unknown,
	) {
		let message = `API error ${status}: ${statusText}`;
		if (typeof data === "string" && data.length > 0) {
			if (data.includes("ECONNREFUSED")) {
				message =
					"API server is currently unreachable. Please ensure the backend service is running.";
			} else if (data.length < 200) {
				message = data;
			}
		} else if (data && typeof data === "object" && "message" in data) {
			message = String((data as { message: unknown }).message);
		}
		super(message);
		this.name = "ApiError";
	}
}

export function isRetryableError(error: unknown): boolean {
	if (error instanceof ApiError) {
		return error.status >= 500 || error.status === 408 || error.status === 429;
	}
	return true;
}

let cachedAuthToken: string | null | undefined;

export function getCachedAuthToken(): string | null {
	if (typeof window === "undefined") return null;
	if (cachedAuthToken !== undefined) {
		return cachedAuthToken;
	}
	try {
		cachedAuthToken =
			localStorage.getItem("kizen:auth:token") ||
			localStorage.getItem("bearer_token");
	} catch {
		cachedAuthToken = null;
	}
	return cachedAuthToken;
}

export function setCachedAuthToken(token: string): void {
	cachedAuthToken = token;
	if (typeof window === "undefined") return;
	try {
		localStorage.setItem("bearer_token", token);
		localStorage.setItem("kizen:auth:token", token);
	} catch {
		// ignore storage access errors
	}
}

export function clearCachedAuthToken(): void {
	cachedAuthToken = null;
	if (typeof window === "undefined") return;
	try {
		localStorage.removeItem("bearer_token");
		localStorage.removeItem("kizen:auth:token");
	} catch {
		// ignore storage access errors
	}
}

const getBaseUrl = (): string => {
	const browserUrl =
		typeof window !== "undefined"
			? (window as unknown as { __ENV__?: { VITE_API_URL?: string } }).__ENV__
					?.VITE_API_URL || import.meta.env.VITE_API_URL
			: import.meta.env.VITE_API_URL || process.env.VITE_API_URL;

	if (typeof window !== "undefined") {
		if (!browserUrl) {
			throw new Error("VITE_API_URL environment variable is required");
		}
		return browserUrl;
	}

	const internalOrigin = process.env.API_INTERNAL_URL;
	if (internalOrigin) {
		if (!browserUrl) {
			throw new Error("VITE_API_URL environment variable is required");
		}
		if (browserUrl.startsWith("http")) {
			return browserUrl;
		}
		const cleanPath = browserUrl.startsWith("/")
			? browserUrl
			: `/${browserUrl}`;
		return `${internalOrigin.replace(/\/$/, "")}${cleanPath}`;
	}

	if (browserUrl?.startsWith("http")) {
		return browserUrl;
	}

	throw new Error(
		"API_INTERNAL_URL (or full URL VITE_API_URL) environment variable is required",
	);
};

async function fetchFreshAuthToken(): Promise<string | null> {
	const { authClient } = await import("#/lib/auth-client");
	const tokenRes = await authClient.token();
	if (tokenRes.data?.token) {
		setCachedAuthToken(tokenRes.data.token);
		return tokenRes.data.token;
	}
	return null;
}

export async function apiFetch<T>(
	path: string,
	options: RequestInit & { _retried?: boolean } = {},
): Promise<T> {
	const baseUrl = getBaseUrl().replace(/\/$/, "");
	const cleanPath = path.startsWith("/") ? path : `/${path}`;
	const url = `${baseUrl}${cleanPath}`;

	const headers = new Headers(options.headers);
	if (!headers.has("Content-Type") && options.body) {
		headers.set("Content-Type", "application/json");
	}

	// Dynamic token resolution
	if (typeof window !== "undefined" && !headers.has("Authorization")) {
		try {
			const token = getCachedAuthToken() ?? (await fetchFreshAuthToken());

			if (token) {
				headers.set("Authorization", `Bearer ${token}`);
			} else if (import.meta.env.DEV) {
				headers.set("Authorization", "Bearer dev");
			}
		} catch {
			if (import.meta.env.DEV) {
				headers.set("Authorization", "Bearer dev");
			}
		}
	} else if (typeof window === "undefined" && !headers.has("Authorization")) {
		// Server-side rendering fallback in development
		if (process.env.NODE_ENV !== "production") {
			headers.set("Authorization", "Bearer dev");
		}
	}

	const response = await fetch(url, {
		...options,
		headers,
	});

	// Handle 401 token refresh retry on client
	if (
		response.status === 401 &&
		typeof window !== "undefined" &&
		!options._retried
	) {
		try {
			clearCachedAuthToken();
			const freshToken = await fetchFreshAuthToken();
			if (freshToken) {
				const retryHeaders = new Headers(options.headers);
				retryHeaders.set("Authorization", `Bearer ${freshToken}`);
				return apiFetch<T>(path, {
					...options,
					headers: retryHeaders,
					_retried: true,
				});
			}
		} catch {
			// fall through to throw ApiError
		}
	}

	if (!response.ok) {
		let errorData: unknown = null;
		try {
			const rawText = await response.text();
			try {
				errorData = JSON.parse(rawText);
			} catch {
				errorData = rawText;
			}
		} catch {
			errorData = null;
		}
		throw new ApiError(response.status, response.statusText, errorData);
	}

	if (response.status === 204) {
		return null as unknown as T;
	}

	return response.json() as Promise<T>;
}
