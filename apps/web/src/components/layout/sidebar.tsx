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
}

const NAV_ITEM_BASE =
	"w-full h-7 px-2.5 rounded-[6px] text-[13px] flex items-center gap-2.5 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-white/40";
const NAV_ITEM_ACTIVE = "bg-[#28282a] text-[#fefefe] font-medium";
const NAV_ITEM_INACTIVE =
	"text-[#909092] hover:text-[#e4e4e7] hover:bg-white/[0.04]";
const SECTION_TOGGLE_BASE =
	"flex items-center gap-1.5 text-[12px] font-medium text-[#909092] hover:text-[#e4e4e7] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white/40 rounded-[4px]";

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

	// Server state via TanStack Query (deduplicated across Home, BreadcrumbTree, Sidebar)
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
				className={`fixed top-9 bottom-0 left-0 z-30 w-[210px] bg-[#111112] flex flex-col justify-between select-none motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-in-out ${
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
										aria-current={isHomeActive ? "page" : undefined}
										className={`${NAV_ITEM_BASE} ${
											isHomeActive ? NAV_ITEM_ACTIVE : NAV_ITEM_INACTIVE
										}`}
									>
										<Home className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
										<span className="truncate">Home</span>
									</Link>

									{targetProjectsWorkspaceId ? (
										<Link
											to="/ws/$workspaceId"
											params={{ workspaceId: targetProjectsWorkspaceId }}
											aria-current={isProjectsActive ? "page" : undefined}
											className={`${NAV_ITEM_BASE} ${
												isProjectsActive ? NAV_ITEM_ACTIVE : NAV_ITEM_INACTIVE
											}`}
										>
											<Box
												className="w-3.5 h-3.5 shrink-0"
												strokeWidth={1.75}
											/>
											<span className="truncate">Projects</span>
										</Link>
									) : (
										<Link
											to="/ws"
											aria-current={isWorkspacesIndex ? "page" : undefined}
											className={`${NAV_ITEM_BASE} ${
												isWorkspacesIndex ? NAV_ITEM_ACTIVE : NAV_ITEM_INACTIVE
											}`}
										>
											<Box
												className="w-3.5 h-3.5 shrink-0"
												strokeWidth={1.75}
											/>
											<span className="truncate">Projects</span>
										</Link>
									)}

									{trackingApiAvailable && activeWorkspaceId ? (
										<Link
											to="/ws/$workspaceId/track"
											params={{ workspaceId: activeWorkspaceId }}
											aria-current={isTrackRoute ? "page" : undefined}
											className={`${NAV_ITEM_BASE} ${
												isTrackRoute ? NAV_ITEM_ACTIVE : NAV_ITEM_INACTIVE
											}`}
										>
											<Activity
												className="w-3.5 h-3.5 shrink-0"
												strokeWidth={1.75}
											/>
											<span className="truncate">Tracking</span>
										</Link>
									) : null}
								</div>
							) : null}
						</div>

						{/* Your Clients Section (same hierarchy level as Workspace) */}
						<div className="flex flex-col gap-1">
							<div className="h-6 pl-2.5 pr-1 flex items-center justify-between gap-1">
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
									className="shrink-0 w-5 h-5 flex items-center justify-center rounded-[5px] text-white hover:bg-[#28282a] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white/40"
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
													aria-current={isClientActive ? "page" : undefined}
													className={`${NAV_ITEM_BASE} ${
														isClientActive ? NAV_ITEM_ACTIVE : NAV_ITEM_INACTIVE
													}`}
												>
													<span className="w-3.5 h-3.5 shrink-0 flex items-center justify-center">
														<span
															className={`w-1.5 h-1.5 rounded-full ${
																isClientActive ? "bg-[#fefefe]" : "bg-[#5a5a5e]"
															}`}
														/>
													</span>
													<span className="truncate">{ws.name}</span>
												</Link>
											);
										})
									) : (
										<span className="px-2.5 py-1 text-[12px] text-[#6d6d70]">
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
						className="w-7 h-7 rounded-[6px] text-[#909092] hover:text-[#fefefe] hover:bg-[#28282a] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white/40"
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
