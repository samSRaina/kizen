import { useCallback, useEffect, useId, useRef, useState } from "react";
import { fetchBoardState } from "#/lib/api/board";
import { ApiError } from "#/lib/api/client";
import { useArchiveProjectMutation } from "#/lib/api/projects";
import { fetchTask } from "#/lib/api/tasks";
import type { Project } from "#/lib/types";
import { ModalDialog } from "./modal-dialog";

export interface PendingArchiveConfirmation {
	project: Project;
	stintId: string | null;
	taskId: string | null;
}

export function useArchiveProjectFlow(workspaceId: string) {
	const archiveProjectMutation = useArchiveProjectMutation(workspaceId);
	const [archivingId, setArchivingId] = useState<string | null>(null);
	const [archiveError, setArchiveError] = useState<string | null>(null);
	const [pendingArchive, setPendingArchive] =
		useState<PendingArchiveConfirmation | null>(null);

	const requestArchive = useCallback(
		async (project: Project): Promise<boolean> => {
			setArchiveError(null);
			setArchivingId(project.id);
			try {
				await archiveProjectMutation.mutateAsync(project.id);
				return true;
			} catch (err) {
				if (err instanceof ApiError && err.status === 409) {
					try {
						const board = await fetchBoardState();
						setPendingArchive({
							project,
							stintId: board.active_stint_id ?? null,
							taskId: board.task_id ?? null,
						});
						return false;
					} catch {
						// Fall through to showing conflict message if board state fails to load.
					}
				}
				setArchiveError(
					err instanceof Error
						? err.message
						: `Failed to archive ${project.name}.`,
				);
				return false;
			} finally {
				setArchivingId(null);
			}
		},
		[archiveProjectMutation],
	);

	return {
		archivingId,
		archiveError,
		clearArchiveError: () => setArchiveError(null),
		pendingArchive,
		setPendingArchive,
		requestArchive,
	};
}

interface ArchiveProjectModalProps {
	workspaceId: string;
	pending: PendingArchiveConfirmation | null;
	onPendingChange: (next: PendingArchiveConfirmation | null) => void;
	onArchived?: (project: Project) => void;
}

export function ArchiveProjectModal({
	workspaceId,
	pending,
	onPendingChange,
	onArchived,
}: ArchiveProjectModalProps) {
	const titleId = useId();
	const confirmButtonRef = useRef<HTMLButtonElement>(null);
	const archiveProjectMutation = useArchiveProjectMutation(workspaceId);

	const [activeTaskTitle, setActiveTaskTitle] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!pending) {
			setActiveTaskTitle(null);
			setError(null);
			return;
		}
		setError(null);
		setActiveTaskTitle(null);

		if (!pending.taskId) return;
		const controller = new AbortController();
		void fetchTask(
			workspaceId,
			pending.project.id,
			pending.taskId,
			controller.signal,
		)
			.then((task) => {
				if (!controller.signal.aborted) {
					setActiveTaskTitle(task.title);
				}
			})
			.catch(() => {
				// Fallback to generic copy if the task title cannot be resolved.
			});

		return () => controller.abort();
	}, [workspaceId, pending]);

	const handleConfirm = async () => {
		if (!pending || archiveProjectMutation.isPending) return;
		setError(null);

		try {
			await archiveProjectMutation.mutateAsync(
				pending.stintId
					? {
							projectId: pending.project.id,
							confirmedStintId: pending.stintId,
						}
					: pending.project.id,
			);
			const archivedProject = pending.project;
			onPendingChange(null);
			onArchived?.(archivedProject);
		} catch (err) {
			if (err instanceof ApiError && err.status === 409) {
				try {
					const freshBoard = await fetchBoardState();
					onPendingChange({
						project: pending.project,
						stintId: freshBoard.active_stint_id ?? null,
						taskId: freshBoard.task_id ?? null,
					});
					setError(
						freshBoard.active_stint_id
							? "Active work changed since this prompt opened. Confirm again to stop the current stint and archive."
							: "No active stint remains. Click Archive project again to finish.",
					);
					return;
				} catch {
					// Fall through to showing original conflict error.
				}
			}
			setError(
				err instanceof Error
					? err.message
					: `Failed to archive ${pending.project.name}.`,
			);
		}
	};

	return (
		<ModalDialog
			isOpen={Boolean(pending)}
			onClose={() => onPendingChange(null)}
			titleId={titleId}
			initialFocusRef={confirmButtonRef}
		>
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h1
						id={titleId}
						className="text-lg leading-[1.25] font-semibold text-[var(--color-text-heading)] tracking-[-0.015em] [text-wrap:balance]"
					>
						Archive project with active work?
					</h1>
					<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] mt-1 [text-wrap:pretty]">
						{pending?.stintId ? (
							<>
								{activeTaskTitle ? (
									<>
										<span className="text-[var(--color-text-body)] font-medium">
											{activeTaskTitle}
										</span>{" "}
										has a running stint in{" "}
									</>
								) : (
									"An active stint is currently running in "
								)}
								<span className="text-[var(--color-text-body)] font-medium">
									{pending.project.name}
								</span>
								. Archiving stops that stint, moves the task back to Todo, and
								makes the project read-only until restored.
							</>
						) : (
							<>
								Archive{" "}
								<span className="text-[var(--color-text-body)] font-medium">
									{pending?.project.name}
								</span>
								? It will become read-only until restored.
							</>
						)}
					</p>
				</div>
				<button
					type="button"
					onClick={() => onPendingChange(null)}
					aria-label="Close dialog"
					className="px-2 py-1 rounded-md text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
				>
					Close
				</button>
			</div>

			{error ? (
				<div
					role="alert"
					aria-live="polite"
					className="p-3 rounded-lg bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-text)] text-xs leading-[1.5]"
				>
					{error}
				</div>
			) : null}

			<div className="flex items-center justify-end gap-2 pt-1">
				<button
					type="button"
					onClick={() => onPendingChange(null)}
					className="h-8 px-3 text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
				>
					Cancel
				</button>
				<button
					ref={confirmButtonRef}
					type="button"
					disabled={archiveProjectMutation.isPending}
					onClick={() => void handleConfirm()}
					className="h-8 px-4 text-xs font-medium rounded-md bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] transition-colors motion-safe:active:scale-[0.99] cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
				>
					{archiveProjectMutation.isPending ? "Archiving…" : "Archive project"}
				</button>
			</div>
		</ModalDialog>
	);
}
