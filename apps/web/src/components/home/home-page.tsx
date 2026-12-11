import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { CreateWorkspaceModal } from "#/components/modals/create-workspace-modal";
import { useWorkspacesQuery } from "#/lib/api/workspaces";

const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	year: "numeric",
});

function formatCreatedDate(isoDate: string): string {
	const parsed = new Date(isoDate);
	if (Number.isNaN(parsed.getTime())) return "—";
	return DATE_FORMATTER.format(parsed);
}

const WORKSPACES_SKELETON = (
	<div className="flex flex-col motion-safe:animate-pulse">
		{[1, 2, 3, 4].map((n) => (
			<div
				key={n}
				className="h-[44px] px-4 sm:px-5 border-b border-[var(--color-border-hairline)] flex items-center justify-between gap-3"
			>
				<div className="flex items-center gap-2.5 min-w-0 flex-1">
					<div className="w-5 h-5 rounded-[5px] bg-white/[0.05] shrink-0" />
					<div className="h-3.5 w-36 bg-white/[0.06] rounded" />
				</div>
				<div className="h-3 w-12 bg-white/[0.04] rounded shrink-0" />
				<div className="h-3 w-20 bg-white/[0.04] rounded shrink-0" />
			</div>
		))}
	</div>
);

export function HomePage() {
	const navigate = useNavigate();
	const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
	const {
		data: workspaces = [],
		isLoading,
		isError,
		error,
		refetch,
	} = useWorkspacesQuery();

	const handleSelectWorkspace = (workspaceId: string) => {
		navigate({
			to: "/ws/$workspaceId",
			params: { workspaceId },
		});
	};

	return (
		<div className="h-full w-full flex flex-col overflow-hidden">
			{/* Top Header Bar */}
			<div className="h-11 px-4 sm:px-5 border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-3 shrink-0">
				<h1 className="text-[0.8125rem] leading-none font-medium text-[var(--color-text-heading)] truncate">
					Workspaces
				</h1>

				<button
					type="button"
					onClick={() => setIsCreateModalOpen(true)}
					className="h-7 px-2.5 rounded-[6px] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
				>
					<Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
					<span>New workspace</span>
				</button>
			</div>

			{/* Column Header Row */}
			<div className="h-8 px-4 sm:px-5 border-b border-[var(--color-border-hairline)] flex items-center justify-between gap-2 sm:gap-3 text-[0.6875rem] font-medium text-[var(--color-text-muted)] shrink-0">
				<span className="min-w-0 flex-1">Name</span>
				<span className="w-14 sm:w-24 text-end shrink-0">Rate</span>
				<span className="w-[88px] sm:w-28 text-end shrink-0">Created</span>
			</div>

			{/* Scrollable Rows Body */}
			<div className="flex-1 min-h-0 overflow-y-auto">
				{isLoading ? WORKSPACES_SKELETON : null}

				{isError ? (
					<div className="m-4 sm:m-5 bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-5 text-center flex flex-col items-center gap-2">
						<p className="text-xs leading-[1.5] text-[var(--color-text-body)]">
							Failed to load workspaces:{" "}
							{error?.message || "Could not connect to the API server."}
						</p>
						<button
							type="button"
							onClick={() => refetch()}
							className="h-7 px-2.5 rounded-md text-xs text-[var(--color-text-heading)] bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							Retry
						</button>
					</div>
				) : null}

				{!isLoading && !isError && workspaces.length === 0 ? (
					<div className="m-4 sm:m-5 bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-8 text-center flex flex-col items-center gap-2">
						<p className="text-[0.8125rem] font-medium text-[var(--color-text-body)]">
							No workspaces yet
						</p>
						<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] max-w-sm [text-wrap:pretty]">
							Create a workspace to organize projects and track work.
						</p>
					</div>
				) : null}

				{!isLoading && !isError && workspaces.length > 0 ? (
					<ul className="divide-y divide-[var(--color-border-hairline)]">
						{workspaces.map((ws) => {
							const initial = (ws.name.trim().charAt(0) || "W").toUpperCase();
							return (
								<li
									key={ws.id}
									className="min-h-[44px] px-4 sm:px-5 py-2 flex items-center justify-between gap-2 sm:gap-3 hover:bg-[var(--color-bg-hover-tint)] transition-colors"
								>
									<button
										type="button"
										onClick={() => handleSelectWorkspace(ws.id)}
										title={
											ws.description
												? `${ws.name} — ${ws.description}`
												: ws.name
										}
										className="min-w-0 flex-1 flex items-center gap-2.5 text-start cursor-pointer rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
									>
										<span className="w-5 h-5 rounded-[5px] bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] flex items-center justify-center shrink-0 text-[0.6875rem] font-medium text-[var(--color-text-secondary)]">
											{initial}
										</span>
										<span className="min-w-0 flex items-baseline gap-2.5 truncate">
											<span className="text-[0.8125rem] font-medium text-[var(--color-text-heading)] truncate">
												{ws.name}
											</span>
											{ws.description ? (
												<span className="hidden sm:inline text-xs text-[var(--color-text-muted)] truncate">
													{ws.description}
												</span>
											) : null}
										</span>
									</button>

									<span className="w-14 sm:w-24 text-end shrink-0 font-mono tabular-nums text-xs text-[var(--color-text-secondary)]">
										${ws.default_hourly_rate}/hr
									</span>

									<span className="w-[88px] sm:w-28 text-end shrink-0 font-mono tabular-nums text-xs text-[var(--color-text-muted)]">
										{formatCreatedDate(ws.created_at)}
									</span>
								</li>
							);
						})}
					</ul>
				) : null}
			</div>

			{/* Create Workspace Modal */}
			<CreateWorkspaceModal
				isOpen={isCreateModalOpen}
				onClose={() => setIsCreateModalOpen(false)}
			/>
		</div>
	);
}

export default HomePage;
