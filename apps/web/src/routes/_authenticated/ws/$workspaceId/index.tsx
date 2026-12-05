import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
	AlertCircle,
	Briefcase,
	ChevronDown,
	FolderGit2,
	Plus,
	RefreshCw,
	Sparkles,
} from "lucide-react";
import { useState } from "react";
import { ReferenceBanner } from "#/components/common/reference-banner";
import { ReferenceCard } from "#/components/common/reference-card";
import { CreateProjectModal } from "#/components/modals/create-project-modal";
import { projectApiAvailable, trackingApiAvailable } from "#/lib/api/client";
import { useProjectsQuery } from "#/lib/api/projects";
import { useWorkspaceQuery } from "#/lib/api/workspaces";
import type { Project } from "#/lib/types";

export const Route = createFileRoute("/_authenticated/ws/$workspaceId/")({
	component: WorkspaceDetailPage,
});

const WORKSPACE_SKELETON = (
	<div className="h-full w-full p-8 max-w-5xl mx-auto flex flex-col gap-6 motion-safe:animate-pulse">
		<div className="h-10 w-48 bg-white/[0.05] rounded-xl" />
		<div className="h-24 w-full bg-[#121216] rounded-2xl" />
	</div>
);

const PROJECTS_SKELETON = (
	<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
		{[1, 2, 3].map((n) => (
			<div
				key={n}
				className="w-full bg-[#121216] rounded-2xl p-5 min-h-[140px] motion-safe:animate-pulse"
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
		isFetching: isProjectsFetching,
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
				<AlertCircle className="w-8 h-8 text-rose-400" />
				<p className="text-sm font-medium text-rose-300">
					Could not load workspace
				</p>
				<p className="text-xs text-[#8e8e96]">
					{workspaceError?.message || "Workspace not found"}
				</p>
				<button
					type="button"
					onClick={() => refetchWorkspace()}
					className="h-8 px-3 rounded-lg bg-[#1c1c24] text-xs text-white flex items-center gap-1.5 cursor-pointer"
				>
					<RefreshCw className="w-3.5 h-3.5" />
					<span>Retry</span>
				</button>
			</div>
		);
	}

	return (
		<div className="h-full w-full overflow-y-auto px-4 sm:px-8 pt-8 pb-12 max-w-5xl mx-auto flex flex-col gap-9 select-none">
			{/* Header: Icon + Title + Metadata pill */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
				<div className="flex items-center gap-4">
					<div className="w-11 h-11 rounded-2xl bg-[#1d4ed8]/20 flex items-center justify-center text-[#60a5fa] shadow-lg shadow-blue-950/20 shrink-0">
						<Briefcase className="w-5 h-5" />
					</div>

					<div>
						<h1 className="text-2xl sm:text-3xl font-semibold text-[#f4f4f5] tracking-tight">
							{workspace.name}
						</h1>
						<p className="text-xs text-[#8e8e96] mt-0.5">
							{workspace.description ||
								"Workspace overview and client projects."}
						</p>
					</div>
				</div>

				{/* Right metadata badges & New Project action */}
				<div className="flex items-center gap-2.5 self-start sm:self-auto">
					{projectApiAvailable ? (
						<button
							type="button"
							onClick={() => setIsCreateProjectOpen(true)}
							className="px-3 py-1.5 rounded-xl bg-white text-black text-xs font-medium hover:bg-zinc-200 transition-colors cursor-pointer flex items-center gap-1.5 shadow-md"
						>
							<Plus className="w-3.5 h-3.5" />
							<span>New Project</span>
						</button>
					) : null}

					<div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#16161b] text-xs font-medium text-[#d4d4d8]">
						<span className="flex items-center gap-1 text-emerald-400 font-mono text-[11px]">
							<span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />$
							{workspace.default_hourly_rate}/hr
						</span>
						{projectApiAvailable ? (
							<>
								<span className="text-[#3f3f46]">·</span>
								<span className="text-[#a1a1aa] font-mono text-[11px]">
									{projects.length}{" "}
									{projects.length === 1 ? "project" : "projects"}
								</span>
							</>
						) : null}
					</div>
				</div>
			</div>

			{/* All projects Section */}
			{projectApiAvailable ? (
				<div className="flex flex-col gap-3">
					<div className="flex items-center justify-between px-0.5">
						<div className="flex items-center gap-2">
							<h2 className="text-xs font-medium uppercase tracking-wider text-[#8e8e96]">
								All projects
							</h2>
							{isProjectsFetching && !isProjectsLoading ? (
								<span className="w-1.5 h-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse" />
							) : null}
						</div>
						<span className="text-[11px] text-[#71717a] font-mono">
							{projects.length} total
						</span>
					</div>

					{/* Projects Loading State */}
					{isProjectsLoading ? PROJECTS_SKELETON : null}

					{/* Projects Error State */}
					{isProjectsError ? (
						<div className="bg-rose-950/20 rounded-2xl p-5 text-center flex flex-col items-center gap-2">
							<p className="text-xs text-rose-300">
								Failed to load projects: {projectsError?.message}
							</p>
							<button
								type="button"
								onClick={() => refetchProjects()}
								className="text-xs text-white bg-[#1c1c24] px-2.5 py-1 rounded cursor-pointer"
							>
								Retry
							</button>
						</div>
					) : null}

					{/* Projects Empty State */}
					{!isProjectsLoading && !isProjectsError && projects.length === 0 ? (
						<div className="bg-[#121216] rounded-2xl p-8 text-center text-xs text-[#71717a] flex flex-col items-center gap-2">
							<FolderGit2 className="w-6 h-6 text-[#52525b]" />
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
									badgeVariant="default"
									badgeIcon={<FolderGit2 className="w-3 h-3 text-[#71717a]" />}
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
								className="text-xs text-[#8e8e96] hover:text-[#f4f4f5] flex items-center gap-1 transition-colors cursor-pointer"
							>
								<span>{showAllProjects ? "Show less" : "See more"}</span>
								<ChevronDown
									className={`w-3.5 h-3.5 motion-safe:transition-transform ${
										showAllProjects ? "rotate-180" : ""
									}`}
								/>
							</button>
						</div>
					) : null}
				</div>
			) : null}

			{/* Action Banner Card */}
			{trackingApiAvailable ? (
				<ReferenceBanner
					title="Accelerate your freelance operations"
					description="Organize projects, manage milestone delivery, and track time against client agreements."
					buttonText="Open Tracking Ledger"
					icon={<Sparkles className="w-5 h-5 text-emerald-400" />}
					onButtonClick={() =>
						navigate({
							to: "/ws/$workspaceId/track",
							params: { workspaceId: workspace.id },
						})
					}
				/>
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
