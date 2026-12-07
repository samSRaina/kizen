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
		const message =
			response.status === 401
				? "Your session has expired. Sign in again."
				: response.status === 404
					? "Workspace not found."
					: response.status >= 500
						? "Workspace service unavailable. Try again."
						: (await response.text()).trim() || "Workspace request failed.";
		throw new ApiError(response.status, message);
	}
	if (response.status === 204) return undefined as T;
	return response.json() as Promise<T>;
}
