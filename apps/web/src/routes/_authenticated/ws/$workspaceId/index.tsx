import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Archive, Box, Plus } from "lucide-react";
import { useState } from "react";
import { CreateProjectModal } from "#/components/modals/create-project-modal";
import { projectApiAvailable } from "#/lib/api/client";
import {
	useArchiveProjectMutation,
	useProjectsQuery,
} from "#/lib/api/projects";
import { useWorkspaceQuery } from "#/lib/api/workspaces";
import type { Project } from "#/lib/types";

export const Route = createFileRoute("/_authenticated/ws/$workspaceId/")({
	component: WorkspaceDetailPage,
});

const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	year: "numeric",
});

function formatCreatedDate(isoDate: string): string {
	const parsed = new Date(isoDate);
	if (Number.isNaN(parsed.getTime())) return "—";
	return DATE_FORMATTER.format(parsed);
}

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
	const navigate = useNavigate();
	const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
	const [archivingId, setArchivingId] = useState<string | null>(null);
	const [archiveError, setArchiveError] = useState<string | null>(null);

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
	} = useProjectsQuery(projectApiAvailable ? workspaceId : null);

	const archiveProjectMutation = useArchiveProjectMutation(workspaceId);

	const handleSelectProject = (project: Project) => {
		navigate({
			to: "/ws/$workspaceId/p/$projectId",
			params: {
				workspaceId,
				projectId: project.id,
			},
		});
	};

	const handleArchiveProject = async (project: Project) => {
		setArchiveError(null);
		setArchivingId(project.id);
		try {
			await archiveProjectMutation.mutateAsync(project.id);
		} catch (err) {
			setArchiveError(
				err instanceof Error
					? err.message
					: `Failed to archive ${project.name}.`,
			);
		} finally {
			setArchivingId(null);
		}
	};

	if (isWorkspaceLoading) {
		return (
			<div className="h-full w-full flex flex-col">
				<div className="h-11 px-4 sm:px-5 border-b border-[var(--color-border-subtle)] flex items-center justify-between shrink-0">
					<div className="h-3.5 w-16 bg-white/[0.06] rounded motion-safe:animate-pulse" />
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

	return (
		<div className="h-full w-full flex flex-col overflow-hidden">
			{/* Top Header Bar */}
			<div className="h-11 px-4 sm:px-5 border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-3 shrink-0">
				<h1 className="text-[0.8125rem] leading-none font-medium text-[var(--color-text-heading)] truncate">
					Projects
				</h1>

				{projectApiAvailable ? (
					<button
						type="button"
						onClick={() => setIsCreateProjectOpen(true)}
						className="h-7 px-2.5 rounded-[6px] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
					>
						<Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
						<span>New project</span>
					</button>
				) : null}
			</div>

			{/* Archive Error Banner */}
			{archiveError ? (
				<div
					role="alert"
					className="mx-4 sm:mx-5 mt-3 px-3 py-2 rounded-lg bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-text)] text-xs flex items-center justify-between gap-2 shrink-0"
				>
					<span className="min-w-0 truncate">{archiveError}</span>
					<button
						type="button"
						onClick={() => setArchiveError(null)}
						className="text-[0.6875rem] underline underline-offset-2 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						Dismiss
					</button>
				</div>
			) : null}

			{/* Column Header Row */}
			<div className="h-8 px-4 sm:px-5 border-b border-[var(--color-border-hairline)] flex items-center justify-between gap-3 text-[0.6875rem] font-medium text-[var(--color-text-muted)] shrink-0">
				<span className="min-w-0 flex-1">Name</span>
				<span className="w-24 sm:w-28 text-end shrink-0">Created</span>
				<span className="w-16 sm:w-20 shrink-0" aria-hidden="true" />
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
							No projects yet
						</p>
						<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] max-w-sm [text-wrap:pretty]">
							Create a project to organize work inside {workspace.name}.
						</p>
					</div>
				) : null}

				{!isProjectsLoading && !isProjectsError && projects.length > 0 ? (
					<ul className="divide-y divide-[var(--color-border-hairline)]">
						{projects.map((project) => {
							const isArchiving = archivingId === project.id;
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
										{formatCreatedDate(project.created_at)}
									</span>

									<div className="w-16 sm:w-20 flex justify-end shrink-0">
										<button
											type="button"
											onClick={() => handleArchiveProject(project)}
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
									</div>
								</li>
							);
						})}
					</ul>
				) : null}
			</div>

			{/* Create Project Modal */}
			{projectApiAvailable ? (
				<CreateProjectModal
					isOpen={isCreateProjectOpen}
					onClose={() => setIsCreateProjectOpen(false)}
					workspaceId={workspace.id}
				/>
			) : null}
		</div>
	);
}
