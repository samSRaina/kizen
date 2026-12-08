import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { ReferenceCard } from "#/components/common/reference-card";
import { CreateProjectModal } from "#/components/modals/create-project-modal";
import { projectApiAvailable } from "#/lib/api/client";
import { useProjectsQuery } from "#/lib/api/projects";
import { useWorkspaceQuery } from "#/lib/api/workspaces";
import type { Project } from "#/lib/types";

export const Route = createFileRoute("/_authenticated/ws/$workspaceId/")({
	component: WorkspaceDetailPage,
});

const WORKSPACE_SKELETON = (
	<div className="h-full w-full p-6 max-w-5xl mx-auto flex flex-col gap-5 motion-safe:animate-pulse">
		<div className="h-8 w-48 bg-white/[0.05] rounded-lg" />
		<div className="h-24 w-full bg-[var(--color-bg-surface)] rounded-lg" />
	</div>
);

const PROJECTS_SKELETON = (
	<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
		{[1, 2, 3].map((n) => (
			<div
				key={n}
				className="w-full bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-4 min-h-[112px] motion-safe:animate-pulse"
			/>
		))}
	</div>
);

function WorkspaceDetailPage() {
	const { workspaceId } = Route.useParams();
	const navigate = useNavigate();
	const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);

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

	const [showAllProjects, setShowAllProjects] = useState(false);
	const displayedProjects = showAllProjects ? projects : projects.slice(0, 6);

	const handleSelectProject = (project: Project) => {
		navigate({
			to: "/ws/$workspaceId/p/$projectId",
			params: {
				workspaceId,
				projectId: project.id,
			},
		});
	};

	if (isWorkspaceLoading) {
		return WORKSPACE_SKELETON;
	}

	if (isWorkspaceError || !workspace) {
		return (
			<div className="h-full w-full p-6 max-w-5xl mx-auto flex flex-col items-center justify-center gap-3 text-center">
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
		<div className="h-full w-full overflow-y-auto px-4 sm:px-6 pt-6 pb-12 max-w-5xl mx-auto flex flex-col gap-6">
			{/* Header: Title + Metadata pill */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-border-subtle)]">
				<div className="min-w-0">
					<h1 className="text-[clamp(1.375rem,2.5vw,1.75rem)] leading-[1.2] font-semibold text-[var(--color-text-heading)] tracking-[-0.02em] break-words [text-wrap:balance]">
						{workspace.name}
					</h1>
					<p className="text-[0.8125rem] leading-[1.5] text-[var(--color-text-muted)] mt-1 [text-wrap:pretty] max-w-2xl">
						{workspace.description || "Workspace overview and client projects."}
					</p>
				</div>

				{/* Right metadata badges & Create Project action */}
				<div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
					{projectApiAvailable ? (
						<button
							type="button"
							onClick={() => setIsCreateProjectOpen(true)}
							title="Create project"
							aria-label="Create project"
							className="w-7 h-7 rounded-[6px] text-[var(--color-text-heading)] hover:bg-[var(--color-bg-active)] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
						>
							<Plus className="w-4 h-4 shrink-0" />
						</button>
					) : null}

					<div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-xs font-medium text-[var(--color-text-secondary)]">
						<span className="font-mono tabular-nums text-[0.6875rem] text-[var(--color-text-secondary)]">
							${workspace.default_hourly_rate}/hr
						</span>
						{projectApiAvailable ? (
							<>
								<span
									aria-hidden="true"
									className="text-[var(--color-text-muted)]"
								>
									·
								</span>
								<span className="text-[var(--color-text-muted)] font-mono tabular-nums text-[0.6875rem]">
									{projects.length}{" "}
									{projects.length === 1 ? "project" : "projects"}
								</span>
							</>
						) : null}
					</div>
				</div>
			</div>

			{/* Projects List */}
			{projectApiAvailable ? (
				<div className="flex flex-col gap-3">
					{/* Projects Loading State */}
					{isProjectsLoading ? PROJECTS_SKELETON : null}

					{/* Projects Error State */}
					{isProjectsError ? (
						<div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-5 text-center flex flex-col items-center gap-2">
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

					{/* Projects Empty State */}
					{!isProjectsLoading && !isProjectsError && projects.length === 0 ? (
						<div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-8 text-center text-xs text-[var(--color-text-muted)] flex flex-col items-center gap-1.5">
							<p className="text-[0.8125rem] font-medium text-[var(--color-text-body)]">
								No projects found
							</p>
							<p className="text-xs leading-[1.5] [text-wrap:pretty]">
								Create your first project in this workspace to track tasks.
							</p>
						</div>
					) : null}

					{/* Projects Grid */}
					{!isProjectsLoading && !isProjectsError && projects.length > 0 ? (
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
							{displayedProjects.map((project) => (
								<ReferenceCard
									key={project.id}
									category={`${project.ticket_id_prefix} · ${project.category || "Active Project"}`}
									title={project.name}
									description={
										project.description || "Project specifications & tickets."
									}
									badgeText={`$${project.default_hourly_rate}/hr baseline`}
									onClick={() => handleSelectProject(project)}
								/>
							))}
						</div>
					) : null}

					{projects.length > 6 ? (
						<div className="flex justify-center pt-1">
							<button
								type="button"
								onClick={() => setShowAllProjects((prev) => !prev)}
								className="px-2.5 py-1 rounded-md text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
							>
								{showAllProjects ? "Show less" : "See more"}
							</button>
						</div>
					) : null}
				</div>
			) : null}

			{/* Create Project Modal */}
			{projectApiAvailable ? (
				<CreateProjectModal
					isOpen={isCreateProjectOpen}
					onClose={() => setIsCreateProjectOpen(false)}
					workspaceId={workspace.id}
					defaultRate={workspace.default_hourly_rate}
				/>
			) : null}
		</div>
	);
}
