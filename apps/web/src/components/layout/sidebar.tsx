import { Link, useLocation } from "@tanstack/react-router";
import { Activity, Box, Home, Plus, Settings } from "lucide-react";
import { useId, useState } from "react";
import { CreateWorkspaceModal } from "#/components/modals/create-workspace-modal";
import { trackingApiAvailable } from "#/lib/api/client";
import { useWorkspacesQuery } from "#/lib/api/workspaces";
import { parseWorkspaceRoute } from "#/lib/routes";

interface SidebarProps {
	id?: string;
	isOpen: boolean;
	onOpenSettings?: () => void;
	onNavigate?: () => void;
}

const NAV_ITEM_BASE =
	"w-full h-7 px-2.5 rounded-[6px] text-[0.8125rem] leading-[1.25] flex items-center gap-2.5 transition-colors cursor-pointer text-start focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]";
const NAV_ITEM_ACTIVE =
	"bg-[var(--color-bg-active)] text-[var(--color-text-heading)] font-medium";
const NAV_ITEM_INACTIVE =
	"text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover-tint)]";
const SECTION_TOGGLE_BASE =
	"flex items-center gap-1.5 text-xs leading-[1.25] font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] rounded-[4px]";

function SectionCaret({ isOpen }: { isOpen: boolean }) {
	return (
		<svg
			viewBox="0 0 8 8"
			className={`w-[7px] h-[7px] shrink-0 fill-current motion-safe:transition-transform motion-safe:duration-150 ${
				isOpen ? "rotate-0" : "-rotate-90"
			}`}
			aria-hidden="true"
		>
			<path d="M1.2 2.2h5.6L4 6.1 1.2 2.2z" />
		</svg>
	);
}

export function Sidebar({
	id = "app-sidebar",
	isOpen,
	onOpenSettings,
	onNavigate,
}: SidebarProps) {
	const pathname = useLocation({ select: (loc) => loc.pathname });
	const { workspaceId: activeWorkspaceId, projectId: activeProjectId } =
		parseWorkspaceRoute(pathname);

	const [isWorkspaceOpen, setIsWorkspaceOpen] = useState(true);
	const [isClientsOpen, setIsClientsOpen] = useState(true);
	const [isCreateWorkspaceOpen, setIsCreateWorkspaceOpen] = useState(false);

	const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
	const workspacePanelId = `sidebar-workspace-${rawId}`;
	const clientsPanelId = `sidebar-clients-${rawId}`;

	const { data: workspaces = [] } = useWorkspacesQuery();

	const targetProjectsWorkspaceId =
		activeWorkspaceId ?? workspaces[0]?.id ?? null;
	const isHomeActive = pathname === "/";
	const isWorkspacesIndex = pathname === "/ws" || pathname === "/ws/";
	const isTrackRoute = pathname.endsWith("/track");
	const isProjectsActive = Boolean(
		(activeWorkspaceId && !activeProjectId && !isTrackRoute) ||
			isWorkspacesIndex,
	);

	return (
		<>
			<aside
				id={id}
				className={`fixed top-9 bottom-0 inset-s-0 z-30 w-[210px] bg-[var(--color-bg-chrome)] flex flex-col justify-between select-none motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-in-out ${
					isOpen ? "translate-x-0" : "-translate-x-full"
				}`}
				aria-label="Application Sidebar"
				inert={!isOpen}
			>
				{/* Scrollable Top Navigation */}
				<div className="flex-1 min-h-0 overflow-y-auto flex flex-col px-2 py-2.5 gap-4">
					<nav className="flex flex-col gap-4" aria-label="Primary Navigation">
						{/* Workspace Section */}
						<div className="flex flex-col gap-1">
							<div className="h-6 px-2.5 flex items-center">
								<button
									type="button"
									onClick={() => setIsWorkspaceOpen((prev) => !prev)}
									aria-expanded={isWorkspaceOpen}
									aria-controls={workspacePanelId}
									className={SECTION_TOGGLE_BASE}
								>
									<span>Workspace</span>
									<SectionCaret isOpen={isWorkspaceOpen} />
								</button>
							</div>

							{isWorkspaceOpen ? (
								<div id={workspacePanelId} className="flex flex-col gap-0.5">
									<Link
										to="/"
										onClick={onNavigate}
										aria-current={isHomeActive ? "page" : undefined}
										className={`${NAV_ITEM_BASE} ${
											isHomeActive ? NAV_ITEM_ACTIVE : NAV_ITEM_INACTIVE
										}`}
									>
										<Home className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
										<span className="min-w-0 truncate">Home</span>
									</Link>

									{targetProjectsWorkspaceId ? (
										<Link
											to="/ws/$workspaceId"
											params={{ workspaceId: targetProjectsWorkspaceId }}
											onClick={onNavigate}
											aria-current={isProjectsActive ? "page" : undefined}
											className={`${NAV_ITEM_BASE} ${
												isProjectsActive ? NAV_ITEM_ACTIVE : NAV_ITEM_INACTIVE
											}`}
										>
											<Box
												className="w-3.5 h-3.5 shrink-0"
												strokeWidth={1.75}
											/>
											<span className="min-w-0 truncate">Projects</span>
										</Link>
									) : (
										<Link
											to="/ws"
											onClick={onNavigate}
											aria-current={isWorkspacesIndex ? "page" : undefined}
											className={`${NAV_ITEM_BASE} ${
												isWorkspacesIndex ? NAV_ITEM_ACTIVE : NAV_ITEM_INACTIVE
											}`}
										>
											<Box
												className="w-3.5 h-3.5 shrink-0"
												strokeWidth={1.75}
											/>
											<span className="min-w-0 truncate">Projects</span>
										</Link>
									)}

									{trackingApiAvailable && activeWorkspaceId ? (
										<Link
											to="/ws/$workspaceId/track"
											params={{ workspaceId: activeWorkspaceId }}
											onClick={onNavigate}
											aria-current={isTrackRoute ? "page" : undefined}
											className={`${NAV_ITEM_BASE} ${
												isTrackRoute ? NAV_ITEM_ACTIVE : NAV_ITEM_INACTIVE
											}`}
										>
											<Activity
												className="w-3.5 h-3.5 shrink-0"
												strokeWidth={1.75}
											/>
											<span className="min-w-0 truncate">Tracking</span>
										</Link>
									) : null}
								</div>
							) : null}
						</div>

						{/* Your Clients Section */}
						<div className="flex flex-col gap-1">
							<div className="h-6 ps-2.5 pe-1 flex items-center justify-between gap-1">
								<button
									type="button"
									onClick={() => setIsClientsOpen((prev) => !prev)}
									aria-expanded={isClientsOpen}
									aria-controls={clientsPanelId}
									className={SECTION_TOGGLE_BASE}
								>
									<span>Your Clients</span>
									<SectionCaret isOpen={isClientsOpen} />
								</button>
								<button
									type="button"
									onClick={() => setIsCreateWorkspaceOpen(true)}
									title="Add client"
									aria-label="Add client"
									className="shrink-0 w-5 h-5 flex items-center justify-center rounded-[5px] text-[var(--color-text-heading)] hover:bg-[var(--color-bg-active)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
								>
									<Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
								</button>
							</div>

							{isClientsOpen ? (
								<div id={clientsPanelId} className="flex flex-col gap-0.5">
									{workspaces.length > 0 ? (
										workspaces.map((ws) => {
											const isClientActive =
												activeWorkspaceId === ws.id &&
												!activeProjectId &&
												!isTrackRoute;
											return (
												<Link
													key={ws.id}
													to="/ws/$workspaceId"
													params={{ workspaceId: ws.id }}
													onClick={onNavigate}
													title={ws.name}
													aria-current={isClientActive ? "page" : undefined}
													className={`${NAV_ITEM_BASE} ${
														isClientActive ? NAV_ITEM_ACTIVE : NAV_ITEM_INACTIVE
													}`}
												>
													<span className="w-3.5 h-3.5 shrink-0 flex items-center justify-center">
														<span
															className={`w-1.5 h-1.5 rounded-full ${
																isClientActive
																	? "bg-[var(--color-text-heading)]"
																	: "bg-[#6d6d72]"
															}`}
														/>
													</span>
													<span className="min-w-0 truncate">{ws.name}</span>
												</Link>
											);
										})
									) : (
										<span className="px-2.5 py-1 text-xs leading-[1.35] text-[var(--color-text-muted)]">
											No clients yet
										</span>
									)}
								</div>
							) : null}
						</div>
					</nav>
				</div>

				{/* Bottom Pinned Settings (icon-only) */}
				<div className="p-2.5 shrink-0">
					<button
						type="button"
						onClick={onOpenSettings}
						title="Settings"
						aria-label="Settings"
						className="w-7 h-7 rounded-[6px] text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-active)] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
					>
						<Settings className="w-3.5 h-3.5" strokeWidth={1.75} />
					</button>
				</div>
			</aside>

			{/* Client / Workspace Creation Modal */}
			<CreateWorkspaceModal
				isOpen={isCreateWorkspaceOpen}
				onClose={() => setIsCreateWorkspaceOpen(false)}
			/>
		</>
	);
}
