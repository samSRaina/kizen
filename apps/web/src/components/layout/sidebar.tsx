import { Link, useLocation } from "@tanstack/react-router";
import { Activity, Box, Settings } from "lucide-react";
import { useId, useState } from "react";
import { trackingApiAvailable } from "#/lib/api/client";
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

	const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
	const workspacePanelId = `sidebar-workspace-${rawId}`;

	const isTrackRoute = pathname.endsWith("/track");
	const isProjectsActive = Boolean(
		activeWorkspaceId && !activeProjectId && !isTrackRoute,
	);

	return (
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
								{activeWorkspaceId ? (
									<>
										<Link
											to="/ws/$workspaceId"
											params={{ workspaceId: activeWorkspaceId }}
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

										{trackingApiAvailable ? (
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
									</>
								) : (
									<p className="px-2.5 py-1.5 text-xs leading-[1.35] text-[var(--color-text-muted)]">
										Select a workspace
									</p>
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
	);
}
