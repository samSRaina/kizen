import { createFileRoute, Link } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import { type KeyboardEvent, useRef, useState } from "react";
import { KanbanBoard } from "#/components/kanban/kanban-board";
import { ProjectOverview } from "#/components/project/project-overview";
import { WorkspaceUnavailable } from "#/components/shared/workspace-unavailable";
import { ProjectStintsPanel } from "#/components/stints/project-stints-panel";
import { useBoardQuery } from "#/lib/api/board";
import { projectApiAvailable } from "#/lib/api/client";
import { useLabelsQuery } from "#/lib/api/labels";
import { useProjectQuery, useRestoreProjectMutation } from "#/lib/api/projects";
import { useTasksQuery } from "#/lib/api/tasks";
import { useWorkspaceQuery } from "#/lib/api/workspaces";

export type ProjectTab = "overview" | "tasks" | "stints";

export const Route = createFileRoute(
	"/_authenticated/ws/$workspaceId/p/$projectId/",
)({
	validateSearch: (search: Record<string, unknown>): { tab?: ProjectTab } => ({
		tab:
			search.tab === "overview"
				? "overview"
				: search.tab === "stints"
					? "stints"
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

const PROJECT_TABS: readonly { id: ProjectTab; label: string }[] = [
	{ id: "overview", label: "Overview" },
	{ id: "tasks", label: "Tasks" },
	{ id: "stints", label: "Stints" },
];

function ProjectDetailPage() {
	const { workspaceId, projectId } = Route.useParams();
	const { tab: searchTab } = Route.useSearch();
	const tab: ProjectTab = searchTab ?? "tasks";
	const navigate = Route.useNavigate();

	const tabRefs = useRef<Record<ProjectTab, HTMLButtonElement | null>>({
		overview: null,
		tasks: null,
		stints: null,
	});
	const [restoreError, setRestoreError] = useState<string | null>(null);

	// Prefetch tasks, labels, and board state in parallel with project lookup (async-parallel)
	useTasksQuery(workspaceId, projectId);
	useLabelsQuery(workspaceId, projectId);
	useBoardQuery();

	const { data: workspace } = useWorkspaceQuery(workspaceId);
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
		const idx = PROJECT_TABS.findIndex((t) => t.id === current);
		if (idx === -1) return;

		let next: ProjectTab | null = null;
		if (e.key === "ArrowRight") {
			next = PROJECT_TABS[(idx + 1) % PROJECT_TABS.length].id;
		} else if (e.key === "ArrowLeft") {
			next =
				PROJECT_TABS[(idx - 1 + PROJECT_TABS.length) % PROJECT_TABS.length].id;
		} else if (e.key === "Home") {
			next = PROJECT_TABS[0].id;
		} else if (e.key === "End") {
			next = PROJECT_TABS[PROJECT_TABS.length - 1].id;
		}

		if (next) {
			e.preventDefault();
			selectTab(next);
			tabRefs.current[next]?.focus();
		}
	};

	const handleRestoreFromPanel = async () => {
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

	const isWorkspaceArchived = Boolean(workspace?.archived_at);
	const isArchived = project.archived_at !== null;
	const isReadOnly = isArchived || isWorkspaceArchived;

	const renderArchivedBanner = (entityLabel: string) =>
		isWorkspaceArchived ? (
			<div className="px-3.5 py-2.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-3">
				<p className="text-xs leading-[1.5] text-[var(--color-text-secondary)]">
					Parent workspace is archived. {entityLabel} changes are locked until
					the workspace is restored.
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
		) : isArchived ? (
			<div className="px-3.5 py-2.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-3">
				<p className="text-xs leading-[1.5] text-[var(--color-text-secondary)]">
					This project is archived. {entityLabel} changes are locked until
					restored.
				</p>
				<button
					type="button"
					disabled={restoreProjectMutation.isPending}
					onClick={() => void handleRestoreFromPanel()}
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
		) : null;

	return (
		<div className="h-full w-full flex flex-col overflow-hidden">
			{/* Top Header Bar with Overview / Tasks / Stints Toggle */}
			<div className="h-11 px-4 sm:px-5 border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-3 shrink-0">
				<div
					role="tablist"
					aria-label="Project sections"
					className="flex items-center gap-2 min-w-0"
				>
					{PROJECT_TABS.map((item) => {
						const active = tab === item.id;
						return (
							<button
								key={item.id}
								ref={(el) => {
									tabRefs.current[item.id] = el;
								}}
								id={`project-tab-${item.id}`}
								type="button"
								role="tab"
								aria-selected={active}
								aria-controls={`project-panel-${item.id}`}
								tabIndex={active ? 0 : -1}
								onClick={() => selectTab(item.id)}
								onKeyDown={(e) => handleTabKeyDown(e, item.id)}
								className={`h-7 px-3 rounded-[6px] border text-xs font-medium leading-none transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
									active
										? "bg-[var(--color-bg-active)] border-[var(--color-border-subtle)] text-[var(--color-text-heading)]"
										: "bg-[var(--color-bg-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
								}`}
							>
								{item.label}
							</button>
						);
					})}
				</div>

				{isReadOnly ? (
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
					<ProjectOverview
						project={project}
						isWorkspaceArchived={isWorkspaceArchived}
					/>
				</div>
			) : tab === "stints" ? (
				<div
					id="project-panel-stints"
					role="tabpanel"
					aria-labelledby="project-tab-stints"
					className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 pt-5 pb-12 flex flex-col gap-4"
				>
					{renderArchivedBanner("Stint")}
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
					<ProjectStintsPanel
						workspaceId={workspaceId}
						project={project}
						isReadOnly={isReadOnly}
					/>
				</div>
			) : (
				<div
					id="project-panel-tasks"
					role="tabpanel"
					aria-labelledby="project-tab-tasks"
					className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 pt-5 pb-12 flex flex-col gap-4"
				>
					{renderArchivedBanner("Task and label")}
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
