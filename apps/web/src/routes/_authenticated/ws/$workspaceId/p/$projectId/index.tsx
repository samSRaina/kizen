import { createFileRoute } from "@tanstack/react-router";
import { KanbanBoard } from "#/components/kanban/kanban-board";
import { WorkspaceUnavailable } from "#/components/shared/workspace-unavailable";
import { useBoardQuery } from "#/lib/api/board";
import { projectApiAvailable } from "#/lib/api/client";
import { useLabelsQuery } from "#/lib/api/labels";
import { useProjectQuery } from "#/lib/api/projects";
import { useTasksQuery } from "#/lib/api/tasks";

export const Route = createFileRoute(
	"/_authenticated/ws/$workspaceId/p/$projectId/",
)({
	component: projectApiAvailable
		? ProjectKanbanPage
		: () => <WorkspaceUnavailable title="Project" />,
});

const PROJECT_SKELETON = (
	<div className="h-full w-full p-6 flex flex-col gap-5 motion-safe:animate-pulse">
		<div className="h-8 w-48 bg-white/[0.05] rounded-lg" />
		<div className="flex gap-3 overflow-hidden">
			{[1, 2, 3, 4, 5].map((n) => (
				<div
					key={n}
					className="w-[276px] min-h-[420px] shrink-0 bg-[var(--color-bg-sunken)] rounded-xl"
				/>
			))}
		</div>
	</div>
);

function ProjectKanbanPage() {
	const { workspaceId, projectId } = Route.useParams();

	// Prefetch tasks, labels, and board state in parallel with project lookup (async-parallel)
	useTasksQuery(workspaceId, projectId);
	useLabelsQuery(workspaceId, projectId);
	useBoardQuery();

	const {
		data: project,
		isLoading,
		isError,
		error,
		refetch,
	} = useProjectQuery(workspaceId, projectId);

	if (isLoading) {
		return PROJECT_SKELETON;
	}

	if (isError || !project) {
		return (
			<div className="h-full w-full p-6 flex flex-col items-center justify-center gap-3 text-center">
				<p className="text-sm leading-[1.35] font-medium text-[var(--color-text-body)]">
					Could not load project
				</p>
				<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] [text-wrap:pretty]">
					{error?.message || "Project not found or unavailable."}
				</p>
				<button
					type="button"
					onClick={() => refetch()}
					className="h-8 px-3 rounded-md bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] text-xs font-medium text-[var(--color-text-heading)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
				>
					Retry
				</button>
			</div>
		);
	}

	return (
		<div className="h-full w-full overflow-y-auto px-4 sm:px-6 pt-6 pb-12 flex flex-col gap-5">
			{/* Header */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-border-subtle)]">
				<div className="flex flex-col items-start gap-1 min-w-0">
					<h1 className="text-start text-[clamp(1.375rem,2.5vw,1.75rem)] leading-[1.2] font-semibold text-[var(--color-text-heading)] tracking-[-0.02em] break-words [text-wrap:balance]">
						{project.name}
					</h1>
					{project.description ? (
						<p className="text-start text-[0.8125rem] leading-[1.5] text-[var(--color-text-muted)] [text-wrap:pretty] max-w-2xl">
							{project.description}
						</p>
					) : null}
				</div>
			</div>

			{/* Kanban Board Component */}
			<KanbanBoard project={project} />
		</div>
	);
}
