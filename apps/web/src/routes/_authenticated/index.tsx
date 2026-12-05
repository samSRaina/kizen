import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "#/components/home/home-page";
import { WorkspaceUnavailable } from "#/components/shared/workspace-unavailable";
import { workspaceApiAvailable } from "#/lib/api/client";

export const Route = createFileRoute("/_authenticated/")({
	component: workspaceApiAvailable
		? HomePage
		: () => <WorkspaceUnavailable title="Home" />,
});
