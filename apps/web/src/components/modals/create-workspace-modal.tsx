import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useCreateWorkspaceMutation } from "#/lib/api/workspaces";
import { ModalDialog } from "./modal-dialog";

interface CreateWorkspaceModalProps {
	isOpen: boolean;
	onClose: () => void;
}

export function CreateWorkspaceModal({
	isOpen,
	onClose,
}: CreateWorkspaceModalProps) {
	const navigate = useNavigate();
	const createWorkspaceMutation = useCreateWorkspaceMutation();
	const titleId = useId();
	const nameInputRef = useRef<HTMLInputElement>(null);

	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [rate, setRate] = useState("85");
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (isOpen) {
			setName("");
			setDescription("");
			setRate("85");
			setError(null);
		}
	}, [isOpen]);

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		const trimmedName = name.trim();
		if (!trimmedName) {
			setError("Workspace name is required.");
			return;
		}

		const parsedRate = Number.parseInt(rate, 10);
		if (Number.isNaN(parsedRate) || parsedRate < 0) {
			setError("Hourly rate must be a non-negative number.");
			return;
		}

		setError(null);
		try {
			const newWs = await createWorkspaceMutation.mutateAsync({
				name: trimmedName,
				description: description.trim() || null,
				default_hourly_rate: parsedRate,
			});
			onClose();
			navigate({
				to: "/ws/$workspaceId",
				params: { workspaceId: newWs.id },
			});
		} catch (err) {
			setError(
				err instanceof Error ? err.message : "Failed to create workspace.",
			);
		}
	};

	return (
		<ModalDialog
			isOpen={isOpen}
			onClose={onClose}
			titleId={titleId}
			initialFocusRef={nameInputRef}
		>
			{/* Header */}
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h1
						id={titleId}
						className="text-lg leading-[1.25] font-semibold text-[var(--color-text-heading)] tracking-[-0.015em] [text-wrap:balance]"
					>
						Create Workspace
					</h1>
					<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] mt-1 [text-wrap:pretty]">
						Set up an operational workspace for client engagements.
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

			{/* Error message */}
			{error ? (
				<div
					role="alert"
					className="p-3 rounded-lg bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-text)] text-xs leading-[1.5]"
				>
					{error}
				</div>
			) : null}

			{/* Form */}
			<form onSubmit={handleSubmit} className="flex flex-col gap-4">
				<div className="flex flex-col gap-1.5">
					<label
						htmlFor="ws-name"
						className="text-xs font-medium text-[var(--color-text-secondary)]"
					>
						Workspace Name *
					</label>
					<input
						ref={nameInputRef}
						id="ws-name"
						type="text"
						required
						placeholder="e.g. Acme Client Ops"
						value={name}
						onChange={(e) => setName(e.target.value)}
						className="w-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-sm text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-3 py-2 rounded-lg outline-none focus:border-[var(--color-border-focus)] transition-colors"
					/>
				</div>

				<div className="flex flex-col gap-1.5">
					<label
						htmlFor="ws-rate"
						className="text-xs font-medium text-[var(--color-text-secondary)]"
					>
						Default Hourly Rate ($/hr) *
					</label>
					<input
						id="ws-rate"
						type="number"
						min="0"
						step="1"
						required
						placeholder="85"
						value={rate}
						onChange={(e) => setRate(e.target.value)}
						className="w-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-sm text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-3 py-2 rounded-lg outline-none focus:border-[var(--color-border-focus)] transition-colors font-mono tabular-nums"
					/>
				</div>

				<div className="flex flex-col gap-1.5">
					<label
						htmlFor="ws-desc"
						className="text-xs font-medium text-[var(--color-text-secondary)]"
					>
						Description (optional)
					</label>
					<textarea
						id="ws-desc"
						rows={2}
						placeholder="Short summary of client scope or project details…"
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						className="w-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-sm text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-3 py-2 rounded-lg outline-none resize-none focus:border-[var(--color-border-focus)] transition-colors"
					/>
				</div>

				{/* Actions */}
				<div className="flex items-center justify-end gap-2 pt-2">
					<button
						type="button"
						onClick={onClose}
						className="h-8 px-3 text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={createWorkspaceMutation.isPending}
						className="h-8 px-4 text-xs font-medium rounded-md bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] transition-colors motion-safe:active:scale-[0.99] motion-safe:transition-[colors,transform] cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						{createWorkspaceMutation.isPending
							? "Creating…"
							: "Create Workspace"}
					</button>
				</div>
			</form>
		</ModalDialog>
	);
}
