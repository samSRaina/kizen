import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Archive, Box, Plus, RotateCcw } from "lucide-react";
import { type KeyboardEvent, useRef, useState } from "react";
import {
	ArchiveProjectModal,
	useArchiveProjectFlow,
} from "#/components/modals/archive-project-modal";
import { CreateProjectModal } from "#/components/modals/create-project-modal";
import { WorkspaceOverview } from "#/components/workspace/workspace-overview";
import { projectApiAvailable } from "#/lib/api/client";
import {
	useProjectsQuery,
	useRestoreProjectMutation,
} from "#/lib/api/projects";
import {
	useRestoreWorkspaceMutation,
	useWorkspaceQuery,
} from "#/lib/api/workspaces";
import { formatShortDate } from "#/lib/format";
import type { Project } from "#/lib/types";

export type WorkspaceTab = "overview" | "projects";

export const Route = createFileRoute("/_authenticated/ws/$workspaceId/")({
	validateSearch: (
		search: Record<string, unknown>,
	): { tab?: WorkspaceTab } => ({
		tab:
			search.tab === "overview"
				? "overview"
				: search.tab === "projects"
					? "projects"
					: undefined,
	}),
	component: WorkspaceDetailPage,
});

const PROJECTS_SKELETON = (
	<div className="flex flex-col motion-safe:animate-pulse">
		{[1, 2, 3, 4].map((n) => (
			<div
				key={n}
				className="h-[44px] px-4 sm:px-5 border-b border-[var(--color-border-hairline)] flex items-center justify-between gap-4"
			>
				<div className="flex items-center gap-2.5 min-w-0 flex-1">
					<div className="w-5 h-5 rounded-[5px] bg-white/[0.05] shrink-0" />
					<div className="h-3.5 w-36 bg-white/[0.06] rounded" />
				</div>
				<div className="h-3 w-20 bg-white/[0.04] rounded shrink-0" />
			</div>
		))}
	</div>
);

function WorkspaceDetailPage() {
	const { workspaceId } = Route.useParams();
	const { tab: searchTab } = Route.useSearch();
	const tab: WorkspaceTab = searchTab ?? "projects";
	const routeNavigate = Route.useNavigate();
	const navigate = useNavigate();

	const overviewTabRef = useRef<HTMLButtonElement>(null);
	const projectsTabRef = useRef<HTMLButtonElement>(null);

	const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
	const [showArchived, setShowArchived] = useState(false);
	const [restoringId, setRestoringId] = useState<string | null>(null);
	const [restoreError, setRestoreError] = useState<string | null>(null);
	const [restoreWorkspaceError, setRestoreWorkspaceError] = useState<
		string | null
	>(null);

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
	} = useProjectsQuery(projectApiAvailable ? workspaceId : null, showArchived);

	const restoreProjectMutation = useRestoreProjectMutation(workspaceId);
	const restoreWorkspaceMutation = useRestoreWorkspaceMutation();
	const {
		archivingId,
		archiveError,
		clearArchiveError,
		pendingArchive,
		setPendingArchive,
		requestArchive,
	} = useArchiveProjectFlow(workspaceId);

	const selectTab = (nextTab: WorkspaceTab) => {
		if (nextTab === tab) return;
		void routeNavigate({
			search: { tab: nextTab },
		});
	};

	const handleTabKeyDown = (
		e: KeyboardEvent<HTMLButtonElement>,
		current: WorkspaceTab,
	) => {
		if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
			e.preventDefault();
			const next: WorkspaceTab =
				current === "overview" ? "projects" : "overview";
			selectTab(next);
			if (next === "overview") {
				overviewTabRef.current?.focus();
			} else {
				projectsTabRef.current?.focus();
			}
		} else if (e.key === "Home") {
			e.preventDefault();
			selectTab("overview");
			overviewTabRef.current?.focus();
		} else if (e.key === "End") {
			e.preventDefault();
			selectTab("projects");
			projectsTabRef.current?.focus();
		}
	};

	const handleSelectProject = (project: Project) => {
		navigate({
			to: "/ws/$workspaceId/p/$projectId",
			params: {
				workspaceId,
				projectId: project.id,
			},
			search: { tab: "tasks" },
		});
	};

	const handleRestoreProject = async (project: Project) => {
		setRestoreError(null);
		setRestoringId(project.id);
		try {
			await restoreProjectMutation.mutateAsync(project.id);
		} catch (err) {
			setRestoreError(
				err instanceof Error
					? err.message
					: `Failed to restore ${project.name}.`,
			);
		} finally {
			setRestoringId(null);
		}
	};

	const handleRestoreWorkspace = async () => {
		if (!workspace) return;
		setRestoreWorkspaceError(null);
		try {
			await restoreWorkspaceMutation.mutateAsync(workspace.id);
		} catch (err) {
			setRestoreWorkspaceError(
				err instanceof Error ? err.message : "Failed to restore workspace.",
			);
		}
	};

	if (isWorkspaceLoading) {
		return (
			<div className="h-full w-full flex flex-col">
				<div className="h-11 px-4 sm:px-5 border-b border-[var(--color-border-subtle)] flex items-center gap-2 shrink-0 motion-safe:animate-pulse">
					<div className="h-7 w-20 bg-white/[0.06] rounded-[6px]" />
					<div className="h-7 w-20 bg-white/[0.04] rounded-[6px]" />
				</div>
				{PROJECTS_SKELETON}
			</div>
		);
	}

	if (isWorkspaceError || !workspace) {
		return (
			<div className="h-full w-full p-6 flex flex-col items-center justify-center gap-3 text-center">
				<p className="text-sm leading-[1.35] font-medium text-[var(--color-text-body)]">
					Could not load workspace
				</p>
				<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] [text-wrap:pretty]">
					{workspaceError?.message || "Workspace not found"}
				</p>
				<button
					type="button"
					onClick={() => refetchWorkspace()}
					className="h-8 px-3 rounded-md bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] text-xs font-medium text-[var(--color-text-heading)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
				>
					Retry
				</button>
			</div>
		);
	}

	const isWorkspaceArchived = workspace.archived_at !== null;
	const activeError = archiveError ?? restoreError ?? restoreWorkspaceError;

	return (
		<div className="h-full w-full flex flex-col overflow-hidden">
			{/* Top Header Bar with Overview / Projects Toggle */}
			<div className="h-11 px-4 sm:px-5 border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-3 shrink-0">
				<div
					role="tablist"
					aria-label="Workspace sections"
					className="flex items-center gap-2 min-w-0"
				>
					<button
						ref={overviewTabRef}
						id="workspace-tab-overview"
						type="button"
						role="tab"
						aria-selected={tab === "overview"}
						aria-controls="workspace-panel-overview"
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
						ref={projectsTabRef}
						id="workspace-tab-projects"
						type="button"
						role="tab"
						aria-selected={tab === "projects"}
						aria-controls="workspace-panel-projects"
						tabIndex={tab === "projects" ? 0 : -1}
						onClick={() => selectTab("projects")}
						onKeyDown={(e) => handleTabKeyDown(e, "projects")}
						className={`h-7 px-3 rounded-[6px] border text-xs font-medium leading-none transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
							tab === "projects"
								? "bg-[var(--color-bg-active)] border-[var(--color-border-subtle)] text-[var(--color-text-heading)]"
								: "bg-[var(--color-bg-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
						}`}
					>
						Projects
					</button>
				</div>

				<div className="flex items-center gap-2 shrink-0">
					{tab === "projects" && projectApiAvailable ? (
						<>
							<div
								role="tablist"
								aria-label="Project list filter"
								className="flex items-center gap-1.5"
							>
								<button
									type="button"
									role="tab"
									aria-selected={!showArchived}
									onClick={() => {
										setShowArchived(false);
										clearArchiveError();
										setRestoreError(null);
									}}
									className={`h-7 px-2.5 rounded-[6px] border text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
										!showArchived
											? "bg-[var(--color-bg-active)] border-[var(--color-border-subtle)] text-[var(--color-text-heading)]"
											: "bg-[var(--color-bg-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
									}`}
								>
									Active
								</button>
								<button
									type="button"
									role="tab"
									aria-selected={showArchived}
									onClick={() => {
										setShowArchived(true);
										clearArchiveError();
										setRestoreError(null);
									}}
									className={`h-7 px-2.5 rounded-[6px] border text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
										showArchived
											? "bg-[var(--color-bg-active)] border-[var(--color-border-subtle)] text-[var(--color-text-heading)]"
											: "bg-[var(--color-bg-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
									}`}
								>
									Archived
								</button>
							</div>

							{!showArchived && !isWorkspaceArchived ? (
								<button
									type="button"
									onClick={() => setIsCreateProjectOpen(true)}
									className="h-7 px-2.5 rounded-[6px] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
								>
									<Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
									<span>New project</span>
								</button>
							) : null}
						</>
					) : null}

					{isWorkspaceArchived ? (
						<span className="px-2 py-0.5 rounded-[5px] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-[0.6875rem] font-medium text-[var(--color-text-muted)] shrink-0">
							Archived
						</span>
					) : null}
				</div>
			</div>

			{/* Active Tab Panel */}
			{tab === "overview" ? (
				<div
					id="workspace-panel-overview"
					role="tabpanel"
					aria-labelledby="workspace-tab-overview"
					className="flex-1 min-h-0 flex flex-col overflow-hidden"
				>
					<WorkspaceOverview workspace={workspace} />
				</div>
			) : (
				<div
					id="workspace-panel-projects"
					role="tabpanel"
					aria-labelledby="workspace-tab-projects"
					className="flex-1 min-h-0 flex flex-col overflow-hidden"
				>
					{isWorkspaceArchived ? (
						<div className="mx-4 sm:mx-5 mt-3 px-3.5 py-2.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-3 shrink-0">
							<p className="text-xs leading-[1.5] text-[var(--color-text-secondary)]">
								This workspace is archived. Projects and tasks are read-only
								until the workspace is restored.
							</p>
							<button
								type="button"
								disabled={restoreWorkspaceMutation.isPending}
								onClick={() => void handleRestoreWorkspace()}
								className="h-7 px-3 rounded-[6px] bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
							>
								<RotateCcw className="w-3 h-3 shrink-0" strokeWidth={1.75} />
								<span>
									{restoreWorkspaceMutation.isPending
										? "Restoring…"
										: "Restore workspace"}
								</span>
							</button>
						</div>
					) : null}

					{/* Error Banner */}
					{activeError ? (
						<div
							role="alert"
							className="mx-4 sm:mx-5 mt-3 px-3 py-2 rounded-lg bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-text)] text-xs flex items-center justify-between gap-2 shrink-0"
						>
							<span className="min-w-0 truncate">{activeError}</span>
							<button
								type="button"
								onClick={() => {
									clearArchiveError();
									setRestoreError(null);
									setRestoreWorkspaceError(null);
								}}
								className="text-[0.6875rem] underline underline-offset-2 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
							>
								Dismiss
							</button>
						</div>
					) : null}

					{/* Column Header Row */}
					<div className="h-8 px-4 sm:px-5 border-b border-[var(--color-border-hairline)] flex items-center justify-between gap-3 text-[0.6875rem] font-medium text-[var(--color-text-muted)] shrink-0">
						<span className="min-w-0 flex-1">Name</span>
						<span className="w-24 sm:w-28 text-end shrink-0">
							{showArchived ? "Archived" : "Created"}
						</span>
						<span className="w-20 sm:w-24 shrink-0" aria-hidden="true" />
					</div>

					{/* Scrollable Rows Body */}
					<div className="flex-1 min-h-0 overflow-y-auto">
						{isProjectsLoading ? PROJECTS_SKELETON : null}

						{isProjectsError ? (
							<div className="m-4 sm:m-5 bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-5 text-center flex flex-col items-center gap-2">
								<p className="text-xs leading-[1.5] text-[var(--color-text-body)]">
									Failed to load projects: {projectsError?.message}
								</p>
								<button
									type="button"
									onClick={() => refetchProjects()}
									className="h-7 px-2.5 rounded-md text-xs text-[var(--color-text-heading)] bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
								>
									Retry
								</button>
							</div>
						) : null}

						{!isProjectsLoading && !isProjectsError && projects.length === 0 ? (
							<div className="m-4 sm:m-5 bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-8 text-center flex flex-col items-center gap-2">
								<p className="text-[0.8125rem] font-medium text-[var(--color-text-body)]">
									{showArchived ? "No archived projects" : "No projects yet"}
								</p>
								<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] max-w-sm [text-wrap:pretty]">
									{showArchived
										? `Archived projects in ${workspace.name} appear here and can be restored anytime.`
										: `Create a project to organize work inside ${workspace.name}.`}
								</p>
							</div>
						) : null}

						{!isProjectsLoading && !isProjectsError && projects.length > 0 ? (
							<ul className="divide-y divide-[var(--color-border-hairline)]">
								{projects.map((project) => {
									const isArchiving = archivingId === project.id;
									const isRestoring = restoringId === project.id;
									const dateText = formatShortDate(
										showArchived
											? (project.archived_at ?? project.created_at)
											: project.created_at,
									);
									return (
										<li
											key={project.id}
											className="group min-h-[44px] px-4 sm:px-5 py-2 flex items-center justify-between gap-3 hover:bg-[var(--color-bg-hover-tint)] transition-colors"
										>
											<button
												type="button"
												onClick={() => handleSelectProject(project)}
												title={
													project.description
														? `${project.name} — ${project.description}`
														: project.name
												}
												className="min-w-0 flex-1 flex items-center gap-2.5 text-start cursor-pointer rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
											>
												<span className="w-5 h-5 rounded-[5px] bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] flex items-center justify-center shrink-0 text-[var(--color-text-secondary)]">
													<Box className="w-3 h-3" strokeWidth={1.75} />
												</span>
												<span className="min-w-0 flex items-baseline gap-2.5 truncate">
													<span className="text-[0.8125rem] font-medium text-[var(--color-text-heading)] truncate">
														{project.name}
													</span>
													{project.description ? (
														<span className="hidden sm:inline text-xs text-[var(--color-text-muted)] truncate">
															{project.description}
														</span>
													) : null}
												</span>
											</button>

											<span className="w-24 sm:w-28 text-end shrink-0 font-mono tabular-nums text-xs text-[var(--color-text-muted)]">
												{dateText}
											</span>

											<div className="w-20 sm:w-24 flex justify-end shrink-0">
												{isWorkspaceArchived ? null : showArchived ? (
													<button
														type="button"
														onClick={() => void handleRestoreProject(project)}
														disabled={isRestoring}
														aria-label={`Restore ${project.name}`}
														title="Restore project"
														className="h-6 px-2 rounded-[5px] text-[0.6875rem] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-active)] flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
													>
														<RotateCcw
															className="w-3 h-3 shrink-0"
															strokeWidth={1.75}
														/>
														<span className="hidden sm:inline">
															{isRestoring ? "…" : "Restore"}
														</span>
													</button>
												) : (
													<button
														type="button"
														onClick={() => void requestArchive(project)}
														disabled={isArchiving}
														aria-label={`Archive ${project.name}`}
														title="Archive project"
														className="h-6 px-2 rounded-[5px] text-[0.6875rem] font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-active)] flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
													>
														<Archive
															className="w-3 h-3 shrink-0"
															strokeWidth={1.75}
														/>
														<span className="hidden sm:inline">
															{isArchiving ? "…" : "Archive"}
														</span>
													</button>
												)}
											</div>
										</li>
									);
								})}
							</ul>
						) : null}
					</div>
				</div>
			)}

			{/* Modals */}
			{projectApiAvailable ? (
				<>
					<CreateProjectModal
						isOpen={isCreateProjectOpen}
						onClose={() => setIsCreateProjectOpen(false)}
						workspaceId={workspace.id}
					/>
					<ArchiveProjectModal
						workspaceId={workspace.id}
						pending={pendingArchive}
						onPendingChange={setPendingArchive}
					/>
				</>
			) : null}
		</div>
	);
}
