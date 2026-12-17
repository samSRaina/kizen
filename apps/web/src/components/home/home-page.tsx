import { useNavigate } from "@tanstack/react-router";
import { Archive, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import {
	ArchiveWorkspaceModal,
	useArchiveWorkspaceFlow,
} from "#/components/modals/archive-workspace-modal";
import { CreateWorkspaceModal } from "#/components/modals/create-workspace-modal";
import {
	useRestoreWorkspaceMutation,
	useWorkspacesQuery,
} from "#/lib/api/workspaces";
import { formatShortDate } from "#/lib/format";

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
	const [showArchived, setShowArchived] = useState(false);
	const [restoringId, setRestoringId] = useState<string | null>(null);
	const [restoreError, setRestoreError] = useState<string | null>(null);

	const {
		data: workspaces = [],
		isLoading,
		isError,
		error,
		refetch,
	} = useWorkspacesQuery(showArchived);

	const restoreWorkspaceMutation = useRestoreWorkspaceMutation();
	const {
		archivingId,
		archiveError,
		clearArchiveError,
		pendingArchive,
		setPendingArchive,
		requestArchive,
	} = useArchiveWorkspaceFlow();

	const activeError = archiveError ?? restoreError;

	const handleSelectWorkspace = (workspaceId: string) => {
		navigate({
			to: "/ws/$workspaceId",
			params: { workspaceId },
		});
	};

	const handleRestoreWorkspace = async (workspaceId: string, name: string) => {
		setRestoreError(null);
		setRestoringId(workspaceId);
		try {
			await restoreWorkspaceMutation.mutateAsync(workspaceId);
		} catch (err) {
			setRestoreError(
				err instanceof Error ? err.message : `Failed to restore ${name}.`,
			);
		} finally {
			setRestoringId(null);
		}
	};

	return (
		<div className="h-full w-full flex flex-col overflow-hidden">
			{/* Top Header Bar */}
			<div className="h-11 px-4 sm:px-5 border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-3 shrink-0">
				<div className="flex items-center gap-3 min-w-0">
					<h1 className="text-[0.8125rem] leading-none font-medium text-[var(--color-text-heading)] truncate">
						Workspaces
					</h1>

					<div
						role="tablist"
						aria-label="Workspace list filter"
						className="flex items-center gap-1.5"
					>
						<button
							type="button"
							role="tab"
							aria-selected={!showArchived}
							onClick={() => {
								setShowArchived(false);
								clearArchiveError();
								setRestoreError(null);
							}}
							className={`h-7 px-2.5 rounded-[6px] border text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
								!showArchived
									? "bg-[var(--color-bg-active)] border-[var(--color-border-subtle)] text-[var(--color-text-heading)]"
									: "bg-[var(--color-bg-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
							}`}
						>
							Active
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={showArchived}
							onClick={() => {
								setShowArchived(true);
								clearArchiveError();
								setRestoreError(null);
							}}
							className={`h-7 px-2.5 rounded-[6px] border text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
								showArchived
									? "bg-[var(--color-bg-active)] border-[var(--color-border-subtle)] text-[var(--color-text-heading)]"
									: "bg-[var(--color-bg-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
							}`}
						>
							Archived
						</button>
					</div>
				</div>

				{!showArchived ? (
					<button
						type="button"
						onClick={() => setIsCreateModalOpen(true)}
						className="h-7 px-2.5 rounded-[6px] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
					>
						<Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
						<span>New workspace</span>
					</button>
				) : null}
			</div>

			{/* Error Banner */}
			{activeError ? (
				<div
					role="alert"
					className="mx-4 sm:mx-5 mt-3 px-3 py-2 rounded-lg bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-text)] text-xs flex items-center justify-between gap-2 shrink-0"
				>
					<span className="min-w-0 truncate">{activeError}</span>
					<button
						type="button"
						onClick={() => {
							clearArchiveError();
							setRestoreError(null);
						}}
						className="text-[0.6875rem] underline underline-offset-2 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						Dismiss
					</button>
				</div>
			) : null}

			{/* Column Header Row */}
			<div className="h-8 px-4 sm:px-5 border-b border-[var(--color-border-hairline)] flex items-center justify-between gap-2 sm:gap-3 text-[0.6875rem] font-medium text-[var(--color-text-muted)] shrink-0">
				<span className="min-w-0 flex-1">Name</span>
				<span className="w-14 sm:w-24 text-end shrink-0">Rate</span>
				<span className="w-[88px] sm:w-28 text-end shrink-0">
					{showArchived ? "Archived" : "Created"}
				</span>
				<span className="w-20 sm:w-24 shrink-0" aria-hidden="true" />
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
							{showArchived ? "No archived workspaces" : "No workspaces yet"}
						</p>
						<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] max-w-sm [text-wrap:pretty]">
							{showArchived
								? "Archived workspaces appear here and can be restored anytime."
								: "Create a workspace to organize projects and track work."}
						</p>
					</div>
				) : null}

				{!isLoading && !isError && workspaces.length > 0 ? (
					<ul className="divide-y divide-[var(--color-border-hairline)]">
						{workspaces.map((ws) => {
							const initial = (ws.name.trim().charAt(0) || "W").toUpperCase();
							const isArchiving = archivingId === ws.id;
							const isRestoring = restoringId === ws.id;
							const dateText = formatShortDate(
								showArchived
									? (ws.archived_at ?? ws.created_at)
									: ws.created_at,
							);
							return (
								<li
									key={ws.id}
									className="group min-h-[44px] px-4 sm:px-5 py-2 flex items-center justify-between gap-2 sm:gap-3 hover:bg-[var(--color-bg-hover-tint)] transition-colors"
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
										{dateText}
									</span>

									<div className="w-20 sm:w-24 flex justify-end shrink-0">
										{showArchived ? (
											<button
												type="button"
												onClick={() =>
													void handleRestoreWorkspace(ws.id, ws.name)
												}
												disabled={isRestoring}
												aria-label={`Restore ${ws.name}`}
												title="Restore workspace"
												className="h-6 px-2 rounded-[5px] text-[0.6875rem] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-active)] flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
											>
												<RotateCcw
													className="w-3 h-3 shrink-0"
													strokeWidth={1.75}
												/>
												<span className="hidden sm:inline">
													{isRestoring ? "…" : "Restore"}
												</span>
											</button>
										) : (
											<button
												type="button"
												onClick={() => void requestArchive(ws)}
												disabled={isArchiving}
												aria-label={`Archive ${ws.name}`}
												title="Archive workspace"
												className="h-6 px-2 rounded-[5px] text-[0.6875rem] font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-active)] flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
											>
												<Archive
													className="w-3 h-3 shrink-0"
													strokeWidth={1.75}
												/>
												<span className="hidden sm:inline">
													{isArchiving ? "…" : "Archive"}
												</span>
											</button>
										)}
									</div>
								</li>
							);
						})}
					</ul>
				) : null}
			</div>

			{/* Modals */}
			<CreateWorkspaceModal
				isOpen={isCreateModalOpen}
				onClose={() => setIsCreateModalOpen(false)}
			/>
			<ArchiveWorkspaceModal
				pending={pendingArchive}
				onPendingChange={setPendingArchive}
			/>
		</div>
	);
}

export default HomePage;
