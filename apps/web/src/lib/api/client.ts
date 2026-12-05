export const workspaceApiAvailable = false;
export const workspaceApiUnavailableMessage =
	"The workspace API is unavailable. Workspace data and changes will be available once it is connected.";

export async function apiFetch<T>(
	_path: string,
	_options?: RequestInit,
): Promise<T> {
	throw new Error(workspaceApiUnavailableMessage);
}
