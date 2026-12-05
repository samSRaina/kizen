import { Link, useLocation } from "@tanstack/react-router";
import { Activity, Briefcase, FolderPlus, Settings } from "lucide-react";
import { useState } from "react";
import { CreateProjectModal } from "#/components/modals/create-project-modal";
import { projectApiAvailable, trackingApiAvailable } from "#/lib/api/client";
import { useProjectsQuery } from "#/lib/api/projects";
import { parseWorkspaceRoute } from "#/lib/routes";

interface SidebarProps {
	id?: string;
	isOpen: boolean;
	onOpenSettings?: () => void;
}

export function Sidebar({
	id = "app-sidebar",
	isOpen,
	onOpenSettings,
}: SidebarProps) {
	const pathname = useLocation({ select: (loc) => loc.pathname });
	const { workspaceId: activeWorkspaceId, projectId: activeProjectId } =
		parseWorkspaceRoute(pathname);

	const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);

	// Server state via TanStack Query
	const { data: projects = [] } = useProjectsQuery(
		projectApiAvailable ? activeWorkspaceId : null,
	);

	return (
		<>
			<aside
				id={id}
				className={`fixed top-9 bottom-0 left-0 z-30 w-[210px] bg-[#111114] flex flex-col justify-between select-none motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-in-out ${
					isOpen ? "translate-x-0" : "-translate-x-full"
				}`}
				aria-label="Application Sidebar"
				inert={!isOpen}
			>
				{/* Top Navigation Links */}
				<div className="flex flex-col p-2.5 gap-2.5">
					<nav className="flex flex-col gap-0.5">
						{trackingApiAvailable && activeWorkspaceId ? (
							<Link
								to="/ws/$workspaceId/track"
								params={{ workspaceId: activeWorkspaceId || "default" }}
								disabled={!activeWorkspaceId}
								className={`w-full h-7 px-2 rounded-md text-xs flex items-center gap-2.5 transition-colors text-left ${
									activeWorkspaceId
										? "text-[#c4c4cc] hover:text-[#f4f4f5] hover:bg-white/[0.04] cursor-pointer"
										: "text-[#71717a] opacity-50 cursor-not-allowed"
								}`}
							>
								<Activity className="w-3.5 h-3.5 text-[#8e8e96]" />
								<span>Tracking</span>
							</Link>
						) : null}
						<Link
							to="/ws"
							className="w-full h-7 px-2 rounded-md text-xs text-[#c4c4cc] hover:text-[#f4f4f5] hover:bg-white/[0.04] flex items-center gap-2.5 transition-colors cursor-pointer text-left"
						>
							<Briefcase className="w-3.5 h-3.5 text-[#8e8e96]" />
							<span>Workspaces</span>
						</Link>
					</nav>

					{/* Projects Section */}
					{projectApiAvailable && activeWorkspaceId ? (
						<div className="pt-2 flex flex-col">
							<div className="flex items-center justify-between px-2 py-1 text-[#71717a]">
								<span className="text-[11px] font-normal tracking-wide">
									Projects
								</span>
								<button
									type="button"
									onClick={() => setIsCreateProjectOpen(true)}
									title="New project"
									aria-label="New project"
									className="hover:text-white transition-colors cursor-pointer p-0.5 rounded"
								>
									<FolderPlus className="w-3 h-3 text-[#71717a] hover:text-white" />
								</button>
							</div>

							<div className="flex flex-col gap-0.5 mt-1">
								{projects.map((proj) => {
									const isActive = activeProjectId === proj.id;
									return (
										<Link
											key={proj.id}
											to="/ws/$workspaceId/p/$projectId"
											params={{
												workspaceId: activeWorkspaceId,
												projectId: proj.id,
											}}
											className={`w-full h-7 px-2 rounded-md text-xs flex items-center gap-2 transition-colors cursor-pointer text-left truncate ${
												isActive
													? "bg-white/[0.08] text-white font-medium"
													: "text-[#a1a1aa] hover:text-[#f4f4f5] hover:bg-white/[0.04]"
											}`}
										>
											<span className="font-mono text-[10px] text-[#71717a]">
												{proj.ticket_id_prefix}
											</span>
											<span className="truncate">{proj.name}</span>
										</Link>
									);
								})}

								{projects.length === 0 ? (
									<span className="px-2 py-1 text-[11px] text-[#71717a] italic">
										No projects yet
									</span>
								) : null}
							</div>
						</div>
					) : null}
				</div>

				{/* Bottom Pinned Settings */}
				<div className="p-2.5">
					<button
						type="button"
						onClick={onOpenSettings}
						className="w-full h-7 px-2 rounded-md text-xs text-[#c4c4cc] hover:text-[#f4f4f5] hover:bg-white/[0.04] flex items-center gap-2.5 transition-colors cursor-pointer text-left"
					>
						<Settings className="w-3.5 h-3.5 text-[#8e8e96]" />
						<span>Settings</span>
					</button>
				</div>
			</aside>

			{/* Project Creation Modal */}
			{projectApiAvailable && activeWorkspaceId ? (
				<CreateProjectModal
					isOpen={isCreateProjectOpen}
					onClose={() => setIsCreateProjectOpen(false)}
					workspaceId={activeWorkspaceId}
				/>
			) : null}
		</>
	);
}
