import BetterAuthHeader from "#/integrations/better-auth/header-user";
import { BreadcrumbTree } from "./breadcrumb-tree";

interface TaskbarProps {
	isSidebarOpen: boolean;
	onToggleSidebar: () => void;
	onOpenCreateWorkspace?: () => void;
}

export function Taskbar({
	isSidebarOpen,
	onToggleSidebar,
	onOpenCreateWorkspace,
}: TaskbarProps) {
	return (
		<header className="h-9 w-full bg-[var(--color-bg-chrome)] flex items-center justify-between gap-2 px-3 z-40 select-none shrink-0">
			{/* Left controls: Sidebar toggle + Breadcrumb Tree */}
			<div className="flex items-center gap-2 min-w-0 flex-1">
				<button
					type="button"
					onClick={onToggleSidebar}
					title={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
					aria-controls="app-sidebar"
					aria-expanded={isSidebarOpen}
					className="shrink-0 text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] transition-colors cursor-pointer p-1 rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
					aria-label={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
				>
					<svg
						viewBox="0 0 16 16"
						fill="none"
						xmlns="http://www.w3.org/2000/svg"
						className="w-4 h-4 shrink-0"
						aria-hidden="true"
					>
						<rect
							x="2"
							y="2.5"
							width="12"
							height="11"
							rx="2"
							stroke="currentColor"
							strokeWidth="1.2"
						/>
						<rect
							x="2.5"
							y="3"
							width="3.5"
							height="10"
							fill="currentColor"
							rx="0.5"
						/>
					</svg>
				</button>

				{/* {Home symbol} / {workspace toggle} / {project toggle} */}
				<BreadcrumbTree onOpenCreateWorkspace={onOpenCreateWorkspace} />
			</div>

			{/* Right controls: User Profile */}
			<div className="flex items-center shrink-0">
				<BetterAuthHeader />
			</div>
		</header>
	);
}
