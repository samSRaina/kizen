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
	<div className="h-full w-full p-8 max-w-5xl mx-auto flex flex-col gap-6 motion-safe:animate-pulse">
		<div className="h-10 w-48 bg-white/[0.05] rounded-xl" />
		<div className="h-24 w-full bg-[#202022] rounded-2xl" />
	</div>
);

const PROJECTS_SKELETON = (
	<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
		{[1, 2, 3].map((n) => (
			<div
				key={n}
				className="w-full bg-[#202022] rounded-2xl p-5 min-h-[140px] motion-safe:animate-pulse"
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
			<div className="h-full w-full p-8 max-w-5xl mx-auto flex flex-col items-center justify-center gap-3 text-center">
				<p className="text-sm font-medium text-[#ededef]">
					Could not load workspace
				</p>
				<p className="text-xs text-[#909092]">
					{workspaceError?.message || "Workspace not found"}
				</p>
				<button
					type="button"
					onClick={() => refetchWorkspace()}
					className="h-8 px-3 rounded-lg bg-[#262628] text-xs text-white cursor-pointer"
				>
					Retry
				</button>
			</div>
		);
	}

	return (
		<div className="h-full w-full overflow-y-auto px-4 sm:px-8 pt-8 pb-12 max-w-5xl mx-auto flex flex-col gap-9 select-none">
			{/* Header: Title + Metadata pill */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
				<div>
					<h1 className="text-2xl sm:text-3xl font-semibold text-[#f4f4f5] tracking-tight">
						{workspace.name}
					</h1>
					<p className="text-xs text-[#909092] mt-0.5">
						{workspace.description || "Workspace overview and client projects."}
					</p>
				</div>

				{/* Right metadata badges & Create Project action */}
				<div className="flex items-center gap-2.5 self-start sm:self-auto">
					{projectApiAvailable ? (
						<button
							type="button"
							onClick={() => setIsCreateProjectOpen(true)}
							title="Create project"
							aria-label="Create project"
							className="w-7 h-7 rounded-[6px] text-white hover:bg-[#28282a] flex items-center justify-center transition-colors cursor-pointer"
						>
							<Plus className="w-4 h-4" />
						</button>
					) : null}

					<div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#222224] text-xs font-medium text-[#d4d4d8]">
						<span className="font-mono text-[11px] text-[#d4d4d8]">
							${workspace.default_hourly_rate}/hr
						</span>
						{projectApiAvailable ? (
							<>
								<span className="text-[#3f3f46]">·</span>
								<span className="text-[#909092] font-mono text-[11px]">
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
						<div className="bg-[#202022] rounded-2xl p-5 text-center flex flex-col items-center gap-2">
							<p className="text-xs text-[#ededef]">
								Failed to load projects: {projectsError?.message}
							</p>
							<button
								type="button"
								onClick={() => refetchProjects()}
								className="text-xs text-white bg-[#262628] px-2.5 py-1 rounded cursor-pointer"
							>
								Retry
							</button>
						</div>
					) : null}

					{/* Projects Empty State */}
					{!isProjectsLoading && !isProjectsError && projects.length === 0 ? (
						<div className="bg-[#202022] rounded-2xl p-8 text-center text-xs text-[#909092] flex flex-col items-center gap-2">
							<p className="font-medium text-[#ededef]">No projects found</p>
							<p className="text-[11px]">
								Create your first project in this workspace to track tasks.
							</p>
						</div>
					) : null}

					{/* Projects Grid */}
					{!isProjectsLoading && !isProjectsError && projects.length > 0 ? (
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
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
								className="text-xs text-[#909092] hover:text-[#fefefe] transition-colors cursor-pointer"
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
