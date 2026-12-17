import { createFileRoute, Link } from "@tanstack/react-router";
import { WorkspaceUnavailable } from "#/components/shared/workspace-unavailable";
import { ProjectStintsPanel } from "#/components/stints/project-stints-panel";
import { trackingApiAvailable } from "#/lib/api/client";
import { useProjectsQuery } from "#/lib/api/projects";
import { useWorkspaceQuery } from "#/lib/api/workspaces";

export const Route = createFileRoute("/_authenticated/ws/$workspaceId/track/")({
	validateSearch: (
		search: Record<string, unknown>,
	): { projectId?: string } => ({
		projectId:
			typeof search.projectId === "string" && search.projectId
				? search.projectId
				: undefined,
	}),
	component: trackingApiAvailable
		? WorkspaceTrackingPage
		: () => <WorkspaceUnavailable title="Tracking" />,
});

function WorkspaceTrackingPage() {
	const { workspaceId } = Route.useParams();
	const { projectId: searchProjectId } = Route.useSearch();
	const navigate = Route.useNavigate();

	const {
		data: workspace,
		isLoading: isWorkspaceLoading,
		isError: isWorkspaceError,
		error: workspaceError,
		refetch: refetchWorkspace,
	} = useWorkspaceQuery(workspaceId);

	const {
		data: projects = [],
		isLoading: isProjectsLoading,
		isError: isProjectsError,
		error: projectsError,
		refetch: refetchProjects,
	} = useProjectsQuery(workspaceId, false);

	const selectedProject =
		(searchProjectId
			? projects.find((p) => p.id === searchProjectId)
			: undefined) ?? projects[0];

	if (isWorkspaceLoading || isProjectsLoading) {
		return (
			<div className="h-full w-full flex flex-col overflow-hidden">
				<div className="h-11 px-4 sm:px-5 border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-3 shrink-0 motion-safe:animate-pulse">
					<div className="h-4 w-24 bg-white/[0.06] rounded" />
					<div className="h-7 w-40 bg-white/[0.05] rounded" />
				</div>
				<div className="p-6 flex flex-col gap-3 motion-safe:animate-pulse">
					<div className="h-10 bg-[var(--color-bg-surface)] rounded-lg" />
					<div className="h-40 bg-[var(--color-bg-surface)] rounded-lg" />
				</div>
			</div>
		);
	}

	if (isWorkspaceError || !workspace) {
		return (
			<div className="h-full w-full p-6 flex flex-col items-center justify-center gap-3 text-center">
				<p className="text-sm font-medium text-[var(--color-text-body)]">
					Could not load workspace
				</p>
				<p className="text-xs text-[var(--color-text-muted)]">
					{workspaceError?.message || "Workspace not found"}
				</p>
				<button
					type="button"
					onClick={() => refetchWorkspace()}
					className="h-8 px-3 rounded-md bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] text-xs font-medium text-[var(--color-text-heading)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
				>
					Retry
				</button>
			</div>
		);
	}

	const isWorkspaceArchived = workspace.archived_at !== null;

	return (
		<div className="h-full w-full flex flex-col overflow-hidden">
			{/* Top Header Bar */}
			<div className="h-11 px-4 sm:px-5 border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-3 shrink-0">
				<div className="flex items-center gap-3 min-w-0">
					<h1 className="text-[0.8125rem] leading-none font-medium text-[var(--color-text-heading)] shrink-0">
						Tracking
					</h1>

					{projects.length > 0 && selectedProject ? (
						<select
							aria-label="Project for stints"
							value={selectedProject.id}
							onChange={(e) =>
								void navigate({
									search: { projectId: e.target.value },
								})
							}
							className="h-7 px-2.5 rounded-[6px] bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-base sm:text-xs font-medium text-[var(--color-text-body)] outline-none focus-visible:border-[var(--color-border-focus)] cursor-pointer max-w-[200px] sm:max-w-[260px]"
						>
							{projects.map((p) => (
								<option
									key={p.id}
									value={p.id}
									className="bg-[var(--color-bg-elevated)] text-[var(--color-text-body)]"
								>
									{p.name}
								</option>
							))}
						</select>
					) : null}
				</div>

				<div className="flex items-center gap-2 shrink-0">
					<span className="px-2 py-1 rounded-[5px] bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] text-[0.6875rem] font-mono tabular-nums text-[var(--color-text-secondary)]">
						${workspace.default_hourly_rate}/hr
					</span>
				</div>
			</div>

			{/* Scrollable Body */}
			<div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 pt-5 pb-12 flex flex-col gap-4">
				{isWorkspaceArchived ? (
					<div className="px-3.5 py-2.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-3">
						<p className="text-xs leading-[1.5] text-[var(--color-text-secondary)]">
							This workspace is archived. Stints are read-only until the
							workspace is restored.
						</p>
						<Link
							to="/ws/$workspaceId"
							params={{ workspaceId }}
							search={{ tab: "overview" }}
							className="h-7 px-3 rounded-[6px] bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] text-xs font-medium text-[var(--color-text-heading)] flex items-center transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							Open workspace
						</Link>
					</div>
				) : null}

				{isProjectsError ? (
					<div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-5 text-center flex flex-col items-center gap-2">
						<p className="text-xs text-[var(--color-text-body)]">
							Failed to load projects: {projectsError?.message}
						</p>
						<button
							type="button"
							onClick={() => void refetchProjects()}
							className="h-7 px-2.5 rounded-md text-xs text-[var(--color-text-heading)] bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							Retry
						</button>
					</div>
				) : !selectedProject ? (
					<div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-8 text-center flex flex-col items-center gap-2">
						<p className="text-[0.8125rem] font-medium text-[var(--color-text-body)]">
							No active projects
						</p>
						<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] max-w-sm [text-wrap:pretty]">
							Create an active project in {workspace.name} before starting
							timers or logging manual stints.
						</p>
						<Link
							to="/ws/$workspaceId"
							params={{ workspaceId }}
							search={{ tab: "projects" }}
							className="mt-1 h-7 px-3 rounded-md bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] text-xs font-medium text-[var(--color-text-heading)] flex items-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							View projects
						</Link>
					</div>
				) : (
					<ProjectStintsPanel
						workspaceId={workspaceId}
						project={selectedProject}
						isReadOnly={
							isWorkspaceArchived || selectedProject.archived_at !== null
						}
					/>
				)}
			</div>
		</div>
	);
}
