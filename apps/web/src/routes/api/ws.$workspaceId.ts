import { createFileRoute } from "@tanstack/react-router";
import { proxyWorkspaceRequest } from "#/lib/api/workspace-proxy";

export const Route = createFileRoute("/api/ws/$workspaceId")({
	server: {
		handlers: {
			GET: ({ request, params }) => {
				const { workspaceId } = params;
				if (!/^[0-9a-f-]{36}$/i.test(workspaceId)) {
					return new Response("Workspace not found", {
						status: 404,
						headers: { "Cache-Control": "no-store" },
					});
				}
				return proxyWorkspaceRequest(request, `/api/ws/${workspaceId}`);
			},
		},
	},
});
