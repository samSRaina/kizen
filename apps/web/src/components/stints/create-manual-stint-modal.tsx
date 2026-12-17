import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { ModalDialog } from "#/components/modals/modal-dialog";
import { useCreateManualStintMutation } from "#/lib/api/stints";
import {
	formatDurationMs,
	fromLocalDateTimeInput,
	toLocalDateTimeInput,
} from "#/lib/format";
import type { Task } from "#/lib/types";

interface CreateManualStintModalProps {
	isOpen: boolean;
	onClose: () => void;
	workspaceId: string;
	projectId: string;
	projectName: string;
	tasks: Task[];
}

export default function CreateManualStintModal({
	isOpen,
	onClose,
	workspaceId,
	projectId,
	projectName,
	tasks,
}: CreateManualStintModalProps) {
	const titleId = useId();
	const startInputRef = useRef<HTMLInputElement>(null);
	const createMutation = useCreateManualStintMutation(workspaceId, projectId);

	const [taskId, setTaskId] = useState("");
	const [description, setDescription] = useState("");
	const [startedAt, setStartedAt] = useState("");
	const [endedAt, setEndedAt] = useState("");
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!isOpen) return;
		const now = new Date();
		const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
		setTaskId("");
		setDescription("");
		setStartedAt(toLocalDateTimeInput(oneHourAgo.toISOString()));
		setEndedAt(toLocalDateTimeInput(now.toISOString()));
		setError(null);
	}, [isOpen]);

	const startIsoPreview = fromLocalDateTimeInput(startedAt);
	const endIsoPreview = fromLocalDateTimeInput(endedAt);
	const previewDuration =
		startIsoPreview &&
		endIsoPreview &&
		Date.parse(endIsoPreview) > Date.parse(startIsoPreview)
			? formatDurationMs(
					Date.parse(endIsoPreview) - Date.parse(startIsoPreview),
				)
			: null;

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		if (createMutation.isPending) return;

		const startIso = fromLocalDateTimeInput(startedAt);
		const endIso = fromLocalDateTimeInput(endedAt);

		if (!startIso || !endIso) {
			setError("Valid start and end times are required.");
			startInputRef.current?.focus();
			return;
		}
		if (Date.parse(endIso) <= Date.parse(startIso)) {
			setError("End time must be after start time.");
			return;
		}
		if (Date.parse(endIso) > Date.now()) {
			setError("Manual stint end time cannot be in the future.");
			return;
		}

		setError(null);
		try {
			const trimmedDesc = description.trim();
			await createMutation.mutateAsync({
				started_at: startIso,
				ended_at: endIso,
				...(taskId ? { task_id: taskId } : {}),
				...(trimmedDesc ? { description: trimmedDesc } : {}),
			});
			onClose();
		} catch (err) {
			setError(
				err instanceof Error ? err.message : "Failed to log manual stint.",
			);
		}
	};

	return (
		<ModalDialog
			isOpen={isOpen}
			onClose={onClose}
			titleId={titleId}
			initialFocusRef={startInputRef}
		>
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h1
						id={titleId}
						className="text-lg leading-[1.25] font-semibold text-[var(--color-text-heading)] tracking-[-0.015em] [text-wrap:balance]"
					>
						Log manual stint
					</h1>
					<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] mt-1">
						Record completed work inside{" "}
						<span className="text-[var(--color-text-secondary)] font-medium">
							{projectName}
						</span>
						. Overlaps across workspaces are blocked.
					</p>
				</div>
				<button
					type="button"
					onClick={onClose}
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

			<form onSubmit={handleSubmit} className="flex flex-col gap-4">
				<div className="flex flex-col gap-1.5">
					<label
						htmlFor="manual-stint-task"
						className="text-xs font-medium text-[var(--color-text-secondary)]"
					>
						Task (optional)
					</label>
					<select
						id="manual-stint-task"
						name="taskId"
						value={taskId}
						onChange={(e) => setTaskId(e.target.value)}
						className="w-full h-9 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-xs text-[var(--color-text-body)] px-2.5 rounded-lg outline-none focus-visible:border-[var(--color-border-focus)] focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)] cursor-pointer"
					>
						<option
							value=""
							className="bg-[var(--color-bg-elevated)] text-[var(--color-text-body)]"
						>
							Project work (no task)
						</option>
						{tasks.map((t) => (
							<option
								key={t.id}
								value={t.id}
								className="bg-[var(--color-bg-elevated)] text-[var(--color-text-body)]"
							>
								{t.title}
							</option>
						))}
					</select>
				</div>

				<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
					<div className="flex flex-col gap-1.5 min-w-0">
						<label
							htmlFor="manual-stint-start"
							className="text-xs font-medium text-[var(--color-text-secondary)]"
						>
							Start *
						</label>
						<input
							ref={startInputRef}
							id="manual-stint-start"
							name="startedAt"
							type="datetime-local"
							required
							value={startedAt}
							onChange={(e) => {
								setStartedAt(e.target.value);
								if (error) setError(null);
							}}
							className="w-full h-9 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-xs font-mono tabular-nums text-[var(--color-text-body)] px-2.5 rounded-lg outline-none focus-visible:border-[var(--color-border-focus)] focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)]"
						/>
					</div>

					<div className="flex flex-col gap-1.5 min-w-0">
						<label
							htmlFor="manual-stint-end"
							className="text-xs font-medium text-[var(--color-text-secondary)]"
						>
							End *
						</label>
						<input
							id="manual-stint-end"
							name="endedAt"
							type="datetime-local"
							required
							value={endedAt}
							onChange={(e) => {
								setEndedAt(e.target.value);
								if (error) setError(null);
							}}
							className="w-full h-9 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-xs font-mono tabular-nums text-[var(--color-text-body)] px-2.5 rounded-lg outline-none focus-visible:border-[var(--color-border-focus)] focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)]"
						/>
					</div>
				</div>

				<div className="flex items-center justify-between text-xs text-[var(--color-text-muted)] px-1">
					<span>Duration</span>
					<span className="font-mono tabular-nums text-[var(--color-text-heading)]">
						{previewDuration ?? "—"}
					</span>
				</div>

				<div className="flex flex-col gap-1.5">
					<label
						htmlFor="manual-stint-desc"
						className="text-xs font-medium text-[var(--color-text-secondary)]"
					>
						Description (optional)
					</label>
					<textarea
						id="manual-stint-desc"
						name="description"
						rows={2}
						placeholder="Summary of work completed…"
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						className="w-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-sm text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-3 py-2 rounded-lg outline-none resize-none focus:border-[var(--color-border-focus)] transition-colors"
					/>
				</div>

				<div className="flex items-center justify-end gap-2 pt-1">
					<button
						type="button"
						onClick={onClose}
						className="h-8 px-3 text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={createMutation.isPending}
						className="h-8 px-4 text-xs font-medium rounded-md bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] transition-colors motion-safe:active:scale-[0.99] cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						{createMutation.isPending ? "Saving…" : "Log stint"}
					</button>
				</div>
			</form>
		</ModalDialog>
	);
}
