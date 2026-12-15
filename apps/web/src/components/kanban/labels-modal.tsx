import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { type FormEvent, useId, useRef, useState } from "react";
import { ModalDialog } from "#/components/modals/modal-dialog";
import {
	useCreateLabelMutation,
	useDeleteLabelMutation,
	useRenameLabelMutation,
} from "#/lib/api/labels";
import type { ProjectLabel } from "#/lib/types";

interface LabelsModalProps {
	isOpen: boolean;
	onClose: () => void;
	workspaceId: string;
	projectId: string;
	labels: ProjectLabel[];
}

export default function LabelsModal({
	isOpen,
	onClose,
	workspaceId,
	projectId,
	labels,
}: LabelsModalProps) {
	const titleId = useId();
	const inputRef = useRef<HTMLInputElement>(null);

	const createLabelMutation = useCreateLabelMutation(workspaceId, projectId);
	const renameLabelMutation = useRenameLabelMutation(workspaceId, projectId);
	const deleteLabelMutation = useDeleteLabelMutation(workspaceId, projectId);

	const [newName, setNewName] = useState("");
	const [editingId, setEditingId] = useState<string | null>(null);
	const [editingName, setEditingName] = useState("");
	const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	const handleCreate = async (e: FormEvent) => {
		e.preventDefault();
		if (createLabelMutation.isPending) return;
		const trimmed = newName.trim();
		if (!trimmed) {
			setError("Label name is required.");
			inputRef.current?.focus();
			return;
		}
		setError(null);
		try {
			await createLabelMutation.mutateAsync({ name: trimmed });
			setNewName("");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to create label.");
		}
	};

	const handleRename = async (labelId: string) => {
		const trimmed = editingName.trim();
		if (!trimmed) {
			setError("Label name is required.");
			return;
		}
		setError(null);
		try {
			await renameLabelMutation.mutateAsync({
				labelId,
				data: { name: trimmed },
			});
			setEditingId(null);
			setEditingName("");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to rename label.");
		}
	};

	const handleDelete = async (labelId: string) => {
		if (confirmDeleteId !== labelId) {
			setConfirmDeleteId(labelId);
			return;
		}
		setError(null);
		try {
			await deleteLabelMutation.mutateAsync(labelId);
			setConfirmDeleteId(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to delete label.");
		}
	};

	return (
		<ModalDialog
			isOpen={isOpen}
			onClose={onClose}
			titleId={titleId}
			initialFocusRef={inputRef}
		>
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h1
						id={titleId}
						className="text-lg leading-[1.25] font-semibold text-[var(--color-text-heading)] tracking-[-0.015em] [text-wrap:balance]"
					>
						Project labels
					</h1>
					<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] mt-1">
						Create, rename, or remove labels for tasks in this project.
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

			<form onSubmit={handleCreate} className="flex items-center gap-2">
				<input
					ref={inputRef}
					type="text"
					name="newLabel"
					autoComplete="off"
					aria-label="New label name"
					value={newName}
					onChange={(e) => {
						setNewName(e.target.value);
						if (error) setError(null);
					}}
					placeholder="New label name…"
					className="flex-1 min-w-0 h-9 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-xs text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-3 rounded-lg outline-none focus:border-[var(--color-border-focus)] focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)]"
				/>
				<button
					type="submit"
					disabled={createLabelMutation.isPending}
					className="h-9 px-3 rounded-lg bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] disabled:opacity-40 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
				>
					<Plus className="w-3.5 h-3.5" aria-hidden="true" />
					<span>{createLabelMutation.isPending ? "Creating…" : "Create"}</span>
				</button>
			</form>

			{labels.length === 0 ? (
				<div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-6 text-center text-xs text-[var(--color-text-muted)]">
					No labels created yet.
				</div>
			) : (
				<ul className="max-h-64 overflow-y-auto divide-y divide-[var(--color-border-hairline)] border border-[var(--color-border-subtle)] rounded-lg bg-[var(--color-bg-surface)]">
					{labels.map((label) => {
						const isEditing = editingId === label.id;
						const isConfirmingDelete = confirmDeleteId === label.id;
						return (
							<li
								key={label.id}
								className="min-h-[40px] px-3 py-1.5 flex items-center justify-between gap-2"
							>
								{isEditing ? (
									<div className="flex-1 flex items-center gap-1.5 min-w-0">
										<input
											type="text"
											name="renameLabel"
											autoComplete="off"
											aria-label={`Rename ${label.name}`}
											value={editingName}
											onChange={(e) => setEditingName(e.target.value)}
											onKeyDown={(e) => {
												if (e.key === "Enter") {
													e.preventDefault();
													void handleRename(label.id);
												} else if (e.key === "Escape") {
													setEditingId(null);
												}
											}}
											className="flex-1 min-w-0 h-7 bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] text-base sm:text-xs text-[var(--color-text-body)] px-2 rounded-md outline-none focus:border-[var(--color-border-focus)] focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)]"
										/>
										<button
											type="button"
											onClick={() => void handleRename(label.id)}
											disabled={renameLabelMutation.isPending}
											aria-label="Save label name"
											className="w-7 h-7 rounded-md bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] flex items-center justify-center cursor-pointer disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
										>
											<Check className="w-3.5 h-3.5" aria-hidden="true" />
										</button>
										<button
											type="button"
											onClick={() => setEditingId(null)}
											aria-label="Cancel rename"
											className="w-7 h-7 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
										>
											<X className="w-3.5 h-3.5" aria-hidden="true" />
										</button>
									</div>
								) : (
									<>
										<span className="text-xs font-medium text-[var(--color-text-body)] truncate">
											{label.name}
										</span>
										<div className="flex items-center gap-1 shrink-0">
											<button
												type="button"
												onClick={() => {
													setConfirmDeleteId(null);
													setEditingId(label.id);
													setEditingName(label.name);
												}}
												aria-label={`Rename ${label.name}`}
												className="w-7 h-7 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
											>
												<Pencil className="w-3.5 h-3.5" aria-hidden="true" />
											</button>
											<button
												type="button"
												disabled={deleteLabelMutation.isPending}
												onClick={() => void handleDelete(label.id)}
												aria-label={
													isConfirmingDelete
														? `Confirm delete ${label.name}`
														: `Delete ${label.name}`
												}
												className={`h-7 px-2 rounded-md flex items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors cursor-pointer disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)] ${
													isConfirmingDelete
														? "bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-text)]"
														: "text-[var(--color-text-muted)] hover:text-[var(--color-danger-text)] hover:bg-[var(--color-bg-hover-tint)]"
												}`}
											>
												<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
												{isConfirmingDelete ? <span>Confirm</span> : null}
											</button>
										</div>
									</>
								)}
							</li>
						);
					})}
				</ul>
			)}
		</ModalDialog>
	);
}
