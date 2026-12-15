import { Plus, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { ModalDialog } from "#/components/modals/modal-dialog";
import { useCreateLabelMutation } from "#/lib/api/labels";
import {
	useDeleteTaskMutation,
	useUpdateTaskDetailsMutation,
} from "#/lib/api/tasks";
import type { ProjectLabel, Task, TaskPriority, TaskStatus } from "#/lib/types";

interface TaskDetailModalProps {
	task: Task | null;
	workspaceId: string;
	projectId: string;
	labels: ProjectLabel[];
	statuses: readonly { id: TaskStatus; label: string }[];
	onMoveStatus: (task: Task, status: TaskStatus) => void;
	onClose: () => void;
}

const PRIORITIES: { id: TaskPriority | ""; label: string }[] = [
	{ id: "", label: "No priority" },
	{ id: "low", label: "Low" },
	{ id: "medium", label: "Medium" },
	{ id: "high", label: "High" },
	{ id: "critical", label: "Critical" },
];

export default function TaskDetailModal({
	task,
	workspaceId,
	projectId,
	labels,
	statuses,
	onMoveStatus,
	onClose,
}: TaskDetailModalProps) {
	const titleId = useId();
	const titleInputRef = useRef<HTMLInputElement>(null);
	const targetDateInputRef = useRef<HTMLInputElement>(null);

	const updateDetailsMutation = useUpdateTaskDetailsMutation(
		workspaceId,
		projectId,
	);
	const deleteTaskMutation = useDeleteTaskMutation(workspaceId, projectId);
	const createLabelMutation = useCreateLabelMutation(workspaceId, projectId);

	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [status, setStatus] = useState<TaskStatus>("backlog");
	const [priority, setPriority] = useState<TaskPriority | "">("");
	const [startDate, setStartDate] = useState("");
	const [targetDate, setTargetDate] = useState("");
	const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);
	const [newLabelName, setNewLabelName] = useState("");
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!task) return;
		setTitle(task.title);
		setDescription(task.description ?? "");
		setStatus(task.status);
		setPriority(task.priority ?? "");
		setStartDate(task.start_date ?? "");
		setTargetDate(task.target_date ?? "");
		setSelectedLabelIds(task.label_ids);
		setNewLabelName("");
		setConfirmDelete(false);
		setError(null);
	}, [task]);

	const selectedLabelSet = new Set(selectedLabelIds);

	const toggleLabel = (labelId: string) => {
		setSelectedLabelIds((prev) =>
			prev.includes(labelId)
				? prev.filter((id) => id !== labelId)
				: [...prev, labelId],
		);
	};

	const handleQuickCreateLabel = async () => {
		const trimmed = newLabelName.trim();
		if (!trimmed) return;
		setError(null);
		try {
			const created = await createLabelMutation.mutateAsync({ name: trimmed });
			setSelectedLabelIds((prev) =>
				prev.includes(created.id) ? prev : [...prev, created.id],
			);
			setNewLabelName("");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to create label.");
		}
	};

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		if (!task || updateDetailsMutation.isPending) return;

		const trimmedTitle = title.trim();
		if (!trimmedTitle) {
			setError("Task title is required.");
			titleInputRef.current?.focus();
			return;
		}
		if (startDate && targetDate && targetDate < startDate) {
			setError("Target date must be on or after start date.");
			targetDateInputRef.current?.focus();
			return;
		}

		setError(null);
		try {
			await updateDetailsMutation.mutateAsync({
				taskId: task.id,
				data: {
					title: trimmedTitle,
					description: description.trim(),
					priority: priority || null,
					start_date: startDate || null,
					target_date: targetDate || null,
					label_ids: selectedLabelIds,
				},
			});

			if (status !== task.status) {
				onMoveStatus(task, status);
			}
			onClose();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to save task.");
		}
	};

	const handleDelete = async () => {
		if (!task) return;
		if (!confirmDelete) {
			setConfirmDelete(true);
			return;
		}
		setError(null);
		try {
			await deleteTaskMutation.mutateAsync(task.id);
			onClose();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to delete task.");
		}
	};

	return (
		<ModalDialog
			isOpen={Boolean(task)}
			onClose={onClose}
			titleId={titleId}
			initialFocusRef={titleInputRef}
		>
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h1
						id={titleId}
						className="text-lg leading-[1.25] font-semibold text-[var(--color-text-heading)] tracking-[-0.015em] [text-wrap:balance]"
					>
						Edit task
					</h1>
					<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] mt-1">
						Update details, schedule, priority, or project labels.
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
						htmlFor="edit-task-title"
						className="text-xs font-medium text-[var(--color-text-secondary)]"
					>
						Title *
					</label>
					<input
						ref={titleInputRef}
						id="edit-task-title"
						name="title"
						type="text"
						autoComplete="off"
						value={title}
						onChange={(e) => {
							setTitle(e.target.value);
							if (error) setError(null);
						}}
						placeholder="Task title…"
						className="w-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-sm text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-3 py-2 rounded-lg outline-none focus:border-[var(--color-border-focus)] focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)] transition-colors"
					/>
				</div>

				<div className="flex flex-col gap-1.5">
					<label
						htmlFor="edit-task-desc"
						className="text-xs font-medium text-[var(--color-text-secondary)]"
					>
						Description
					</label>
					<textarea
						id="edit-task-desc"
						name="description"
						autoComplete="off"
						rows={3}
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						placeholder="Notes, scope, or acceptance criteria…"
						className="w-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-sm text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-3 py-2 rounded-lg outline-none resize-none focus:border-[var(--color-border-focus)] focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)] transition-colors"
					/>
				</div>

				<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
					<div className="flex flex-col gap-1.5 min-w-0">
						<label
							htmlFor="edit-task-status"
							className="text-xs font-medium text-[var(--color-text-secondary)]"
						>
							Status
						</label>
						<select
							id="edit-task-status"
							name="status"
							value={status}
							onChange={(e) => setStatus(e.target.value as TaskStatus)}
							className="w-full h-9 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-xs text-[var(--color-text-body)] px-2.5 rounded-lg outline-none focus-visible:border-[var(--color-border-focus)] focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)] cursor-pointer"
						>
							{statuses.map((s) => (
								<option
									key={s.id}
									value={s.id}
									className="bg-[var(--color-bg-elevated)] text-[var(--color-text-body)]"
								>
									{s.label}
								</option>
							))}
						</select>
					</div>

					<div className="flex flex-col gap-1.5 min-w-0">
						<label
							htmlFor="edit-task-priority"
							className="text-xs font-medium text-[var(--color-text-secondary)]"
						>
							Priority
						</label>
						<select
							id="edit-task-priority"
							name="priority"
							value={priority}
							onChange={(e) => setPriority(e.target.value as TaskPriority | "")}
							className="w-full h-9 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-xs text-[var(--color-text-body)] px-2.5 rounded-lg outline-none focus-visible:border-[var(--color-border-focus)] focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)] cursor-pointer"
						>
							{PRIORITIES.map((p) => (
								<option
									key={p.id || "none"}
									value={p.id}
									className="bg-[var(--color-bg-elevated)] text-[var(--color-text-body)]"
								>
									{p.label}
								</option>
							))}
						</select>
					</div>
				</div>

				<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
					<div className="flex flex-col gap-1.5 min-w-0">
						<label
							htmlFor="edit-task-start"
							className="text-xs font-medium text-[var(--color-text-secondary)]"
						>
							Start date
						</label>
						<input
							id="edit-task-start"
							name="startDate"
							type="date"
							value={startDate}
							onChange={(e) => setStartDate(e.target.value)}
							className="w-full h-9 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-xs font-mono tabular-nums text-[var(--color-text-body)] px-2.5 rounded-lg outline-none focus:border-[var(--color-border-focus)] focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)]"
						/>
					</div>

					<div className="flex flex-col gap-1.5 min-w-0">
						<label
							htmlFor="edit-task-target"
							className="text-xs font-medium text-[var(--color-text-secondary)]"
						>
							Target date
						</label>
						<input
							ref={targetDateInputRef}
							id="edit-task-target"
							name="targetDate"
							type="date"
							min={startDate || undefined}
							value={targetDate}
							onChange={(e) => setTargetDate(e.target.value)}
							className="w-full h-9 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-xs font-mono tabular-nums text-[var(--color-text-body)] px-2.5 rounded-lg outline-none focus:border-[var(--color-border-focus)] focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)]"
						/>
					</div>
				</div>

				{/* Labels */}
				<div className="flex flex-col gap-2">
					<span className="text-xs font-medium text-[var(--color-text-secondary)]">
						Labels
					</span>
					{labels.length > 0 ? (
						<div className="flex flex-wrap gap-1.5">
							{labels.map((label) => {
								const isSelected = selectedLabelSet.has(label.id);
								return (
									<button
										key={label.id}
										type="button"
										aria-pressed={isSelected}
										onClick={() => toggleLabel(label.id)}
										className={`h-6 px-2 rounded-md border text-[0.6875rem] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)] ${
											isSelected
												? "bg-[var(--color-bg-active)] border-[var(--color-border-default)] text-[var(--color-text-heading)]"
												: "bg-[var(--color-bg-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
										}`}
									>
										{label.name}
									</button>
								);
							})}
						</div>
					) : (
						<p className="text-[0.6875rem] text-[var(--color-text-muted)]">
							No project labels yet.
						</p>
					)}

					<div className="flex items-center gap-1.5">
						<input
							type="text"
							name="newLabelName"
							autoComplete="off"
							aria-label="New label name"
							value={newLabelName}
							onChange={(e) => setNewLabelName(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									void handleQuickCreateLabel();
								}
							}}
							placeholder="Add label…"
							className="flex-1 min-w-0 h-8 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-xs text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-2.5 rounded-md outline-none focus:border-[var(--color-border-focus)] focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)]"
						/>
						<button
							type="button"
							disabled={createLabelMutation.isPending}
							onClick={() => void handleQuickCreateLabel()}
							className="h-8 px-2.5 rounded-md bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] disabled:opacity-40 text-xs font-medium text-[var(--color-text-heading)] flex items-center gap-1 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							<Plus className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Add</span>
						</button>
					</div>
				</div>

				{/* Footer Actions */}
				<div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--color-border-hairline)]">
					<button
						type="button"
						disabled={deleteTaskMutation.isPending}
						onClick={() => void handleDelete()}
						className={`h-8 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)] ${
							confirmDelete
								? "bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-text)]"
								: "text-[var(--color-text-muted)] hover:text-[var(--color-danger-text)] hover:bg-[var(--color-bg-hover-tint)]"
						}`}
					>
						<Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
						<span>{confirmDelete ? "Confirm delete" : "Delete"}</span>
					</button>

					<div className="flex items-center gap-2">
						<button
							type="button"
							onClick={onClose}
							className="h-8 px-3 text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							Cancel
						</button>
						<button
							type="submit"
							disabled={updateDetailsMutation.isPending}
							className="h-8 px-4 text-xs font-medium rounded-md bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] transition-[background-color,transform] motion-safe:active:scale-[0.99] cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							{updateDetailsMutation.isPending ? "Saving…" : "Save changes"}
						</button>
					</div>
				</div>
			</form>
		</ModalDialog>
	);
}
