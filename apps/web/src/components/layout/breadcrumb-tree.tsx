import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { Check, ChevronDown, Home, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { CreateProjectModal } from "#/components/modals/create-project-modal";
import { CreateWorkspaceModal } from "#/components/modals/create-workspace-modal";
import { useDismissableMenu } from "#/hooks/use-dismissable-menu";
import { projectApiAvailable } from "#/lib/api/client";
import { useProjectsQuery } from "#/lib/api/projects";
import { useWorkspacesQuery } from "#/lib/api/workspaces";
import { parseWorkspaceRoute } from "#/lib/routes";

interface BreadcrumbTreeProps {
	onOpenCreateWorkspace?: () => void;
}

export function BreadcrumbTree({ onOpenCreateWorkspace }: BreadcrumbTreeProps) {
	const pathname = useLocation({ select: (loc) => loc.pathname });
	const navigate = useNavigate();

	const { workspaceId: activeWorkspaceId, projectId: activeProjectId } =
		parseWorkspaceRoute(pathname);

	const [isWorkspaceOpen, setIsWorkspaceOpen] = useState(false);
	const [isProjectOpen, setIsProjectOpen] = useState(false);
	const [isCreateWorkspaceOpen, setIsCreateWorkspaceOpen] = useState(false);
	const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);

	const workspaceRef = useRef<HTMLDivElement>(null);
	const workspaceTriggerRef = useRef<HTMLButtonElement>(null);
	const projectRef = useRef<HTMLDivElement>(null);
	const projectTriggerRef = useRef<HTMLButtonElement>(null);

	// Server state via TanStack Query
	const { data: workspaces = [] } = useWorkspacesQuery();
	const { data: projects = [] } = useProjectsQuery(
		projectApiAvailable ? activeWorkspaceId : null,
	);

	const currentWorkspace = activeWorkspaceId
		? (workspaces.find((w) => w.id === activeWorkspaceId) ?? {
				id: activeWorkspaceId,
				name: activeWorkspaceId,
			})
		: null;

	const currentProject =
		projectApiAvailable && activeWorkspaceId && activeProjectId
			? (projects.find((p) => p.id === activeProjectId) ?? {
					id: activeProjectId,
					name: activeProjectId,
				})
			: null;

	useDismissableMenu({
		isOpen: isWorkspaceOpen,
		onClose: () => setIsWorkspaceOpen(false),
		containerRef: workspaceRef,
		triggerRef: workspaceTriggerRef,
	});

	useDismissableMenu({
		isOpen: isProjectOpen,
		onClose: () => setIsProjectOpen(false),
		containerRef: projectRef,
		triggerRef: projectTriggerRef,
	});

	return (
		<>
			<nav
				className="flex items-center gap-1.5 text-xs text-[#8e8e96]"
				aria-label="Breadcrumb Navigation"
			>
				{/* Root: {Home symbol} */}
				<Link
					to="/"
					title="Home"
					aria-label="Home"
					className="flex items-center text-[#8e8e96] hover:text-[#f4f4f5] transition-colors p-1 rounded"
				>
					<Home className="w-3.5 h-3.5" />
				</Link>

				{/* Render / {workspace toggle} ONLY when on a workspace route */}
				{currentWorkspace !== null ? (
					<>
						<span className="text-[#3f3f46] text-xs font-light select-none">
							/
						</span>

						<div className="relative" ref={workspaceRef}>
							<button
								ref={workspaceTriggerRef}
								type="button"
								onClick={() => {
									setIsWorkspaceOpen((prev) => !prev);
									setIsProjectOpen(false);
								}}
								className="flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium text-[#c4c4cc] hover:text-[#f4f4f5] hover:bg-white/[0.05] transition-colors cursor-pointer"
								aria-haspopup="menu"
								aria-expanded={isWorkspaceOpen}
								aria-label={`Workspace: ${currentWorkspace.name}`}
							>
								<span className="truncate max-w-[140px]">
									{currentWorkspace.name}
								</span>
								<ChevronDown className="w-3 h-3 text-[#71717a]" />
							</button>

							{isWorkspaceOpen ? (
								<div
									role="menu"
									aria-label="Select Workspace"
									className="absolute left-0 top-full mt-1.5 w-52 rounded-xl bg-[#18181f] shadow-2xl p-1 z-50 text-xs"
								>
									<div className="px-2.5 py-1.5 text-[10px] uppercase font-semibold text-[#71717a] tracking-wider">
										Workspaces
									</div>
									{workspaces.map((w) => {
										const isSelected = w.id === currentWorkspace.id;
										return (
											<button
												key={w.id}
												type="button"
												role="menuitem"
												onClick={() => {
													setIsWorkspaceOpen(false);
													navigate({
														to: "/ws/$workspaceId",
														params: { workspaceId: w.id },
													});
												}}
												className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
													isSelected
														? "bg-white/[0.08] text-white font-medium"
														: "text-[#a1a1aa] hover:text-white hover:bg-white/[0.04]"
												}`}
											>
												<span className="truncate">{w.name}</span>
												{isSelected ? (
													<Check className="w-3.5 h-3.5 text-white" />
												) : null}
											</button>
										);
									})}
									<div className="my-1 h-px bg-white/[0.06]" />
									<button
										type="button"
										role="menuitem"
										onClick={() => {
											setIsWorkspaceOpen(false);
											if (onOpenCreateWorkspace) {
												onOpenCreateWorkspace();
											} else {
												setIsCreateWorkspaceOpen(true);
											}
										}}
										className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-left text-[#a1a1aa] hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
									>
										<Plus className="w-3.5 h-3.5 text-[#71717a]" />
										<span>Create Workspace</span>
									</button>
								</div>
							) : null}
						</div>
					</>
				) : null}

				{/* Render / {project toggle} ONLY when on a project route */}
				{currentWorkspace !== null && currentProject !== null ? (
					<>
						<span className="text-[#3f3f46] text-xs font-light select-none">
							/
						</span>

						<div className="relative" ref={projectRef}>
							<button
								ref={projectTriggerRef}
								type="button"
								onClick={() => {
									setIsProjectOpen((prev) => !prev);
									setIsWorkspaceOpen(false);
								}}
								className="flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium text-[#c4c4cc] hover:text-[#f4f4f5] hover:bg-white/[0.05] transition-colors cursor-pointer"
								aria-haspopup="menu"
								aria-expanded={isProjectOpen}
								aria-label={`Project: ${currentProject.name}`}
							>
								<span className="truncate max-w-[130px]">
									{currentProject.name}
								</span>
								<ChevronDown className="w-3 h-3 text-[#71717a]" />
							</button>

							{isProjectOpen ? (
								<div
									role="menu"
									aria-label="Select Project"
									className="absolute left-0 top-full mt-1.5 w-48 rounded-xl bg-[#18181f] shadow-2xl p-1 z-50 text-xs"
								>
									<div className="px-2.5 py-1.5 text-[10px] uppercase font-semibold text-[#71717a] tracking-wider">
										Projects in this Workspace
									</div>
									{projects.length > 0 ? (
										projects.map((p) => {
											const isSelected = p.id === currentProject.id;
											return (
												<button
													key={p.id}
													type="button"
													role="menuitem"
													onClick={() => {
														setIsProjectOpen(false);
														navigate({
															to: "/ws/$workspaceId/p/$projectId",
															params: {
																workspaceId: currentWorkspace.id,
																projectId: p.id,
															},
														});
													}}
													className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
														isSelected
															? "bg-white/[0.08] text-white font-medium"
															: "text-[#a1a1aa] hover:text-white hover:bg-white/[0.04]"
													}`}
												>
													<span className="truncate">{p.name}</span>
													{isSelected ? (
														<Check className="w-3.5 h-3.5 text-white" />
													) : null}
												</button>
											);
										})
									) : (
										<div className="px-2.5 py-2 text-xs text-[#71717a]">
											No projects found
										</div>
									)}
									<div className="my-1 h-px bg-white/[0.06]" />
									<button
										type="button"
										role="menuitem"
										onClick={() => {
											setIsProjectOpen(false);
											setIsCreateProjectOpen(true);
										}}
										className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-left text-[#a1a1aa] hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
									>
										<Plus className="w-3.5 h-3.5 text-[#71717a]" />
										<span>New Project</span>
									</button>
								</div>
							) : null}
						</div>
					</>
				) : null}
			</nav>

			{/* Creation Modals */}
			<CreateWorkspaceModal
				isOpen={isCreateWorkspaceOpen}
				onClose={() => setIsCreateWorkspaceOpen(false)}
			/>
			{currentWorkspace ? (
				<CreateProjectModal
					isOpen={isCreateProjectOpen}
					onClose={() => setIsCreateProjectOpen(false)}
					workspaceId={currentWorkspace.id}
				/>
			) : null}
		</>
	);
}
