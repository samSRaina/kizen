import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import { type KeyboardEvent, useRef, useState } from "react";
import { KanbanBoard } from "#/components/kanban/kanban-board";
import { ProjectOverview } from "#/components/project/project-overview";
import { WorkspaceUnavailable } from "#/components/shared/workspace-unavailable";
import { useBoardQuery } from "#/lib/api/board";
import { projectApiAvailable } from "#/lib/api/client";
import { useLabelsQuery } from "#/lib/api/labels";
import { useProjectQuery, useRestoreProjectMutation } from "#/lib/api/projects";
import { useTasksQuery } from "#/lib/api/tasks";

export type ProjectTab = "overview" | "tasks";

export const Route = createFileRoute(
	"/_authenticated/ws/$workspaceId/p/$projectId/",
)({
	validateSearch: (search: Record<string, unknown>): { tab?: ProjectTab } => ({
		tab:
			search.tab === "overview"
				? "overview"
				: search.tab === "tasks"
					? "tasks"
					: undefined,
	}),
	component: projectApiAvailable
		? ProjectDetailPage
		: () => <WorkspaceUnavailable title="Project" />,
});

const PROJECT_SKELETON = (
	<div className="h-full w-full flex flex-col overflow-hidden">
		<div className="h-11 px-4 sm:px-5 border-b border-[var(--color-border-subtle)] flex items-center gap-2 shrink-0 motion-safe:animate-pulse">
			<div className="h-7 w-20 bg-white/[0.06] rounded-[6px]" />
			<div className="h-7 w-16 bg-white/[0.04] rounded-[6px]" />
		</div>
		<div className="flex-1 min-h-0 p-6 flex gap-3 overflow-hidden motion-safe:animate-pulse">
			{[1, 2, 3, 4, 5].map((n) => (
				<div
					key={n}
					className="w-[276px] min-h-[420px] shrink-0 bg-[var(--color-bg-sunken)] rounded-xl"
				/>
			))}
		</div>
	</div>
);

function ProjectDetailPage() {
	const { workspaceId, projectId } = Route.useParams();
	const { tab: searchTab } = Route.useSearch();
	const tab: ProjectTab = searchTab ?? "tasks";
	const navigate = Route.useNavigate();

	const overviewTabRef = useRef<HTMLButtonElement>(null);
	const tasksTabRef = useRef<HTMLButtonElement>(null);
	const [restoreError, setRestoreError] = useState<string | null>(null);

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

	const restoreProjectMutation = useRestoreProjectMutation(workspaceId);

	const selectTab = (nextTab: ProjectTab) => {
		if (nextTab === tab) return;
		void navigate({
			search: { tab: nextTab },
		});
	};

	const handleTabKeyDown = (
		e: KeyboardEvent<HTMLButtonElement>,
		current: ProjectTab,
	) => {
		if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
			e.preventDefault();
			const next: ProjectTab = current === "overview" ? "tasks" : "overview";
			selectTab(next);
			if (next === "overview") {
				overviewTabRef.current?.focus();
			} else {
				tasksTabRef.current?.focus();
			}
		} else if (e.key === "Home") {
			e.preventDefault();
			selectTab("overview");
			overviewTabRef.current?.focus();
		} else if (e.key === "End") {
			e.preventDefault();
			selectTab("tasks");
			tasksTabRef.current?.focus();
		}
	};

	const handleRestoreFromTasks = async () => {
		if (!project) return;
		setRestoreError(null);
		try {
			await restoreProjectMutation.mutateAsync(project.id);
		} catch (err) {
			setRestoreError(
				err instanceof Error ? err.message : "Failed to restore project.",
			);
		}
	};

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

	const isArchived = project.archived_at !== null;

	return (
		<div className="h-full w-full flex flex-col overflow-hidden">
			{/* Top Header Bar with Overview / Tasks Toggle */}
			<div className="h-11 px-4 sm:px-5 border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-3 shrink-0">
				<div
					role="tablist"
					aria-label="Project sections"
					className="flex items-center gap-2 min-w-0"
				>
					<button
						ref={overviewTabRef}
						id="project-tab-overview"
						type="button"
						role="tab"
						aria-selected={tab === "overview"}
						aria-controls="project-panel-overview"
						tabIndex={tab === "overview" ? 0 : -1}
						onClick={() => selectTab("overview")}
						onKeyDown={(e) => handleTabKeyDown(e, "overview")}
						className={`h-7 px-3 rounded-[6px] border text-xs font-medium leading-none transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
							tab === "overview"
								? "bg-[var(--color-bg-active)] border-[var(--color-border-subtle)] text-[var(--color-text-heading)]"
								: "bg-[var(--color-bg-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
						}`}
					>
						Overview
					</button>

					<button
						ref={tasksTabRef}
						id="project-tab-tasks"
						type="button"
						role="tab"
						aria-selected={tab === "tasks"}
						aria-controls="project-panel-tasks"
						tabIndex={tab === "tasks" ? 0 : -1}
						onClick={() => selectTab("tasks")}
						onKeyDown={(e) => handleTabKeyDown(e, "tasks")}
						className={`h-7 px-3 rounded-[6px] border text-xs font-medium leading-none transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
							tab === "tasks"
								? "bg-[var(--color-bg-active)] border-[var(--color-border-subtle)] text-[var(--color-text-heading)]"
								: "bg-[var(--color-bg-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
						}`}
					>
						Tasks
					</button>
				</div>

				{isArchived ? (
					<span className="px-2 py-0.5 rounded-[5px] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-[0.6875rem] font-medium text-[var(--color-text-muted)] shrink-0">
						Archived
					</span>
				) : null}
			</div>

			{/* Active Tab Panel */}
			{tab === "overview" ? (
				<div
					id="project-panel-overview"
					role="tabpanel"
					aria-labelledby="project-tab-overview"
					className="flex-1 min-h-0 flex flex-col overflow-hidden"
				>
					<ProjectOverview project={project} />
				</div>
			) : (
				<div
					id="project-panel-tasks"
					role="tabpanel"
					aria-labelledby="project-tab-tasks"
					className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 pt-5 pb-12 flex flex-col gap-4"
				>
					{isArchived ? (
						<div className="px-3.5 py-2.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-3">
							<p className="text-xs leading-[1.5] text-[var(--color-text-secondary)]">
								This project is archived. Task and label changes are locked
								until restored.
							</p>
							<button
								type="button"
								disabled={restoreProjectMutation.isPending}
								onClick={() => void handleRestoreFromTasks()}
								className="h-7 px-3 rounded-[6px] bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
							>
								<RotateCcw className="w-3 h-3 shrink-0" strokeWidth={1.75} />
								<span>
									{restoreProjectMutation.isPending
										? "Restoring…"
										: "Restore project"}
								</span>
							</button>
						</div>
					) : null}

					{restoreError ? (
						<div
							role="alert"
							className="px-3 py-2 rounded-lg bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-text)] text-xs flex items-center justify-between gap-2"
						>
							<span className="min-w-0 truncate">{restoreError}</span>
							<button
								type="button"
								onClick={() => setRestoreError(null)}
								className="text-[0.6875rem] underline underline-offset-2 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
							>
								Dismiss
							</button>
						</div>
					) : null}

					<KanbanBoard project={project} />
				</div>
			)}
		</div>
	);
}
