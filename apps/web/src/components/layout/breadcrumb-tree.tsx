import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { Check, ChevronDown, Home, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { CreateProjectModal } from "#/components/modals/create-project-modal";
import { CreateWorkspaceModal } from "#/components/modals/create-workspace-modal";
import { useDismissableMenu } from "#/hooks/use-dismissable-menu";
import { projectApiAvailable } from "#/lib/api/client";
import { useProjectQuery, useProjectsQuery } from "#/lib/api/projects";
import { useWorkspaceQuery, useWorkspacesQuery } from "#/lib/api/workspaces";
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

	const { data: workspaces = [] } = useWorkspacesQuery();
	const { data: activeWorkspaceDetail } = useWorkspaceQuery(activeWorkspaceId);
	const { data: projects = [] } = useProjectsQuery(
		projectApiAvailable ? activeWorkspaceId : null,
	);
	const { data: activeProjectDetail } = useProjectQuery(
		projectApiAvailable ? activeWorkspaceId : null,
		projectApiAvailable ? activeProjectId : null,
	);

	const currentWorkspace = activeWorkspaceId
		? (workspaces.find((w) => w.id === activeWorkspaceId) ??
			activeWorkspaceDetail ?? {
				id: activeWorkspaceId,
				name: activeWorkspaceId,
			})
		: null;

	const currentProject =
		projectApiAvailable && activeWorkspaceId && activeProjectId
			? (projects.find((p) => p.id === activeProjectId) ??
				activeProjectDetail ?? {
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
				className="flex items-center gap-1.5 min-w-0 text-xs leading-[1.25] text-[var(--color-text-muted)]"
				aria-label="Breadcrumb Navigation"
			>
				{/* Root: {Home symbol} */}
				<Link
					to="/"
					title="Workspaces"
					aria-label="Home — All workspaces"
					className="shrink-0 flex items-center text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] transition-colors p-1 rounded-[6px] hover:bg-[var(--color-bg-hover-tint)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
				>
					<Home className="w-3.5 h-3.5 shrink-0" />
				</Link>

				{/* Render / {workspace toggle} ONLY when a workspace is selected */}
				{currentWorkspace !== null ? (
					<>
						<span
							aria-hidden="true"
							className="text-[var(--color-text-muted)] text-xs font-light select-none shrink-0"
						>
							/
						</span>

						<div className="relative min-w-0" ref={workspaceRef}>
							<button
								ref={workspaceTriggerRef}
								type="button"
								title={currentWorkspace.name}
								onClick={() => {
									setIsWorkspaceOpen((prev) => !prev);
									setIsProjectOpen(false);
								}}
								className={`flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] text-xs font-medium transition-colors cursor-pointer min-w-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
									isWorkspaceOpen
										? "bg-[var(--color-bg-active)] text-[var(--color-text-heading)]"
										: "text-[var(--color-text-secondary)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)]"
								}`}
								aria-haspopup="menu"
								aria-expanded={isWorkspaceOpen}
								aria-label={`Workspace: ${currentWorkspace.name}`}
							>
								<span className="truncate max-w-[96px] sm:max-w-[140px]">
									{currentWorkspace.name}
								</span>
								<ChevronDown className="w-3 h-3 shrink-0 text-[var(--color-text-muted)]" />
							</button>

							{isWorkspaceOpen ? (
								<div
									role="menu"
									aria-label="Select Workspace"
									className="absolute start-0 top-full mt-1.5 w-52 rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] shadow-2xl p-1 z-50 text-xs flex flex-col gap-0.5"
								>
									<div className="px-2.5 py-1 text-[0.6875rem] font-medium text-[var(--color-text-muted)]">
										Workspace
									</div>
									{workspaces.map((w) => {
										const isSelected = w.id === currentWorkspace.id;
										return (
											<button
												key={w.id}
												type="button"
												role="menuitem"
												title={w.name}
												onClick={() => {
													setIsWorkspaceOpen(false);
													navigate({
														to: "/ws/$workspaceId",
														params: { workspaceId: w.id },
													});
												}}
												className={`w-full h-7 flex items-center justify-between gap-2 px-2.5 rounded-[6px] text-start transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)] ${
													isSelected
														? "bg-[var(--color-bg-active)] text-[var(--color-text-heading)] font-medium"
														: "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover-tint)]"
												}`}
											>
												<span className="min-w-0 truncate">{w.name}</span>
												{isSelected ? (
													<Check className="w-3.5 h-3.5 shrink-0 text-[var(--color-text-heading)]" />
												) : null}
											</button>
										);
									})}
									<div className="my-1 h-px bg-[var(--color-border-subtle)]" />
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
										className="w-full h-7 flex items-center gap-1.5 px-2.5 rounded-[6px] text-start text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
									>
										<Plus className="w-3.5 h-3.5 shrink-0" />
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
						<span
							aria-hidden="true"
							className="text-[var(--color-text-muted)] text-xs font-light select-none shrink-0"
						>
							/
						</span>

						<div className="relative min-w-0" ref={projectRef}>
							<button
								ref={projectTriggerRef}
								type="button"
								title={currentProject.name}
								onClick={() => {
									setIsProjectOpen((prev) => !prev);
									setIsWorkspaceOpen(false);
								}}
								className={`flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] text-xs font-medium transition-colors cursor-pointer min-w-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
									isProjectOpen
										? "bg-[var(--color-bg-active)] text-[var(--color-text-heading)]"
										: "text-[var(--color-text-secondary)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)]"
								}`}
								aria-haspopup="menu"
								aria-expanded={isProjectOpen}
								aria-label={`Project: ${currentProject.name}`}
							>
								<span className="truncate max-w-[84px] sm:max-w-[130px]">
									{currentProject.name}
								</span>
								<ChevronDown className="w-3 h-3 shrink-0 text-[var(--color-text-muted)]" />
							</button>

							{isProjectOpen ? (
								<div
									role="menu"
									aria-label="Select Project"
									className="absolute start-0 top-full mt-1.5 w-48 rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] shadow-2xl p-1 z-50 text-xs flex flex-col gap-0.5"
								>
									<div className="px-2.5 py-1 text-[0.6875rem] font-medium text-[var(--color-text-muted)]">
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
													title={p.name}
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
													className={`w-full h-7 flex items-center justify-between gap-2 px-2.5 rounded-[6px] text-start transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)] ${
														isSelected
															? "bg-[var(--color-bg-active)] text-[var(--color-text-heading)] font-medium"
															: "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover-tint)]"
													}`}
												>
													<span className="min-w-0 truncate">{p.name}</span>
													{isSelected ? (
														<Check className="w-3.5 h-3.5 shrink-0 text-[var(--color-text-heading)]" />
													) : null}
												</button>
											);
										})
									) : (
										<div className="px-2.5 py-2 text-xs text-[var(--color-text-muted)]">
											No projects found
										</div>
									)}
									<div className="my-1 h-px bg-[var(--color-border-subtle)]" />
									<button
										type="button"
										role="menuitem"
										onClick={() => {
											setIsProjectOpen(false);
											setIsCreateProjectOpen(true);
										}}
										className="w-full h-7 flex items-center gap-1.5 px-2.5 rounded-[6px] text-start text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
									>
										<Plus className="w-3.5 h-3.5 shrink-0" />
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
