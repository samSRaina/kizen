import type { ProblemDetails } from "#/lib/types";

export const projectApiAvailable = true;
export const trackingApiAvailable = false;

export class ApiError extends Error {
	constructor(
		public readonly status: number,
		message: string,
	) {
		super(message);
	}
}

async function readErrorMessage(response: Response): Promise<string> {
	if (response.status === 401) {
		return "Your session has expired. Sign in again.";
	}

	const rawText = (await response.text()).trim();
	const contentType = response.headers.get("content-type") ?? "";
	if (
		rawText &&
		(contentType.includes("application/problem+json") ||
			contentType.includes("application/json"))
	) {
		try {
			const parsed = JSON.parse(rawText) as Partial<ProblemDetails>;
			if (typeof parsed.detail === "string" && parsed.detail.trim()) {
				return parsed.detail.trim();
			}
			if (typeof parsed.title === "string" && parsed.title.trim()) {
				return parsed.title.trim();
			}
		} catch {
			// Fall through to status/text fallbacks.
		}
	}

	if (response.status === 404) return "Requested resource was not found.";
	if (response.status >= 500) return "Service unavailable. Please try again.";
	return rawText || "Request failed.";
}

export async function apiFetch<T>(
	path: string,
	options?: RequestInit,
): Promise<T> {
	const headers = new Headers(options?.headers);
	if (options?.body) headers.set("Content-Type", "application/json");
	const response = await fetch(`${import.meta.env.KIZEN_API_PATH}${path}`, {
		...options,
		headers,
		credentials: "same-origin",
		redirect: "error",
	});
	if (!response.ok) {
		throw new ApiError(response.status, await readErrorMessage(response));
	}
	if (response.status === 204) return undefined as T;
	return response.json() as Promise<T>;
}
