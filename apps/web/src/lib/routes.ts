const WORKSPACE_PATH_RE = /^\/ws\/([^/]+)/;
const PROJECT_PATH_RE = /^\/ws\/[^/]+\/p\/([^/]+)/;

export function parseWorkspaceRoute(pathname: string): {
	workspaceId: string | null;
	projectId: string | null;
} {
	const matchWs = pathname.match(WORKSPACE_PATH_RE);
	const matchProj = pathname.match(PROJECT_PATH_RE);
	return {
		workspaceId: matchWs ? matchWs[1] : null,
		projectId: matchProj ? matchProj[1] : null,
	};
}
