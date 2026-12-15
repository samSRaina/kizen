import { RotateCcw } from "lucide-react";
import { useId, useRef, useState } from "react";
import { ModalDialog } from "#/components/modals/modal-dialog";
import { useRestoreTaskMutation, useTasksQuery } from "#/lib/api/tasks";

interface TrashModalProps {
	isOpen: boolean;
	onClose: () => void;
	workspaceId: string;
	projectId: string;
}

const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	year: "numeric",
});

function formatDate(isoDate: string | null): string {
	if (!isoDate) return "—";
	const parsed = new Date(isoDate);
	if (Number.isNaN(parsed.getTime())) return "—";
	return DATE_FORMATTER.format(parsed);
}

export default function TrashModal({
	isOpen,
	onClose,
	workspaceId,
	projectId,
}: TrashModalProps) {
	const titleId = useId();
	const closeButtonRef = useRef<HTMLButtonElement>(null);
	const [restoringId, setRestoringId] = useState<string | null>(null);
	const [restoreError, setRestoreError] = useState<string | null>(null);

	const {
		data: deletedTasks = [],
		isLoading,
		isError,
		error,
		refetch,
	} = useTasksQuery(workspaceId, projectId, true, { enabled: isOpen });

	const restoreTaskMutation = useRestoreTaskMutation(workspaceId, projectId);

	const handleRestore = async (taskId: string) => {
		setRestoreError(null);
		setRestoringId(taskId);
		try {
			await restoreTaskMutation.mutateAsync(taskId);
		} catch (err) {
			setRestoreError(
				err instanceof Error ? err.message : "Failed to restore task.",
			);
		} finally {
			setRestoringId(null);
		}
	};

	return (
		<ModalDialog
			isOpen={isOpen}
			onClose={onClose}
			titleId={titleId}
			initialFocusRef={closeButtonRef}
		>
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h1
						id={titleId}
						className="text-lg leading-[1.25] font-semibold text-[var(--color-text-heading)] tracking-[-0.015em] [text-wrap:balance]"
					>
						Deleted tasks
					</h1>
					<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] mt-1">
						Restore soft-deleted tasks back to this project board.
					</p>
				</div>
				<button
					ref={closeButtonRef}
					type="button"
					onClick={onClose}
					aria-label="Close dialog"
					className="px-2 py-1 rounded-md text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
				>
					Close
				</button>
			</div>

			{restoreError ? (
				<div
					role="alert"
					aria-live="polite"
					className="p-3 rounded-lg bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-text)] text-xs leading-[1.5]"
				>
					{restoreError}
				</div>
			) : null}

			{isLoading ? (
				<div className="flex flex-col gap-2 motion-safe:animate-pulse">
					{[1, 2, 3].map((n) => (
						<div
							key={n}
							className="h-10 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]"
						/>
					))}
				</div>
			) : isError ? (
				<div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-5 text-center flex flex-col items-center gap-2">
					<p className="text-xs text-[var(--color-text-body)]">
						{error?.message || "Could not load deleted tasks."}
					</p>
					<button
						type="button"
						onClick={() => void refetch()}
						className="h-7 px-2.5 rounded-md text-xs text-[var(--color-text-heading)] bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						Retry
					</button>
				</div>
			) : deletedTasks.length === 0 ? (
				<div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-6 text-center text-xs text-[var(--color-text-muted)]">
					Trash is empty.
				</div>
			) : (
				<ul className="max-h-64 overflow-y-auto divide-y divide-[var(--color-border-hairline)] border border-[var(--color-border-subtle)] rounded-lg bg-[var(--color-bg-surface)]">
					{deletedTasks.map((task) => {
						const isRestoring = restoringId === task.id;
						return (
							<li
								key={task.id}
								className="min-h-[44px] px-3 py-2 flex items-center justify-between gap-3"
							>
								<div className="min-w-0 flex flex-col gap-0.5">
									<span className="text-xs font-medium text-[var(--color-text-body)] truncate">
										{task.title}
									</span>
									<span className="text-[0.6875rem] font-mono tabular-nums text-[var(--color-text-muted)]">
										Deleted {formatDate(task.deleted_at)}
									</span>
								</div>
								<button
									type="button"
									disabled={isRestoring}
									onClick={() => void handleRestore(task.id)}
									className="h-7 px-2.5 rounded-md bg-[var(--color-bg-surface-hover)] hover:bg-[var(--color-bg-active-hover)] border border-[var(--color-border-subtle)] text-xs font-medium text-[var(--color-text-heading)] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
								>
									<RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
									<span>{isRestoring ? "Restoring…" : "Restore"}</span>
								</button>
							</li>
						);
					})}
				</ul>
			)}
		</ModalDialog>
	);
}
