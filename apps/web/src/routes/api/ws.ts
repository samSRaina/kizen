import { createFileRoute } from "@tanstack/react-router";
import { proxyWorkspaceRequest } from "#/lib/api/workspace-proxy";

export const Route = createFileRoute("/api/ws")({
	server: {
		handlers: {
			GET: ({ request }) => proxyWorkspaceRequest(request, "/api/ws"),
			POST: ({ request }) => proxyWorkspaceRequest(request, "/api/ws"),
		},
	},
});
