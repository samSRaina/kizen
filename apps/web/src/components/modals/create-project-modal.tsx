import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useCreateProjectMutation } from "#/lib/api/projects";
import { ModalDialog } from "./modal-dialog";

interface CreateProjectModalProps {
	isOpen: boolean;
	onClose: () => void;
	workspaceId: string;
	defaultRate?: number;
}

const WHITESPACE_SPLIT_RE = /\s+/;

export function CreateProjectModal({
	isOpen,
	onClose,
	workspaceId,
	defaultRate = 85,
}: CreateProjectModalProps) {
	const navigate = useNavigate();
	const createProjectMutation = useCreateProjectMutation(workspaceId);
	const titleId = useId();
	const nameInputRef = useRef<HTMLInputElement>(null);

	const [name, setName] = useState("");
	const [prefix, setPrefix] = useState("");
	const [description, setDescription] = useState("");
	const [rate, setRate] = useState(String(defaultRate));
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (isOpen) {
			setName("");
			setPrefix("");
			setDescription("");
			setRate(String(defaultRate));
			setError(null);
		}
	}, [isOpen, defaultRate]);

	const handleNameChange = (val: string) => {
		setName(val);
		if (!prefix || prefix.length < 5) {
			const words = val.trim().split(WHITESPACE_SPLIT_RE);
			const suggested =
				words.length > 1
					? words
							.map((w) => w[0])
							.join("")
							.toUpperCase()
							.slice(0, 4)
					: val.slice(0, 4).toUpperCase();
			if (suggested) {
				setPrefix(suggested);
			}
		}
	};

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		const trimmedName = name.trim();
		if (!trimmedName) {
			setError("Project name is required.");
			return;
		}

		const parsedRate = Number.parseInt(rate, 10);
		const hourlyRate = Number.isNaN(parsedRate) ? defaultRate : parsedRate;

		setError(null);
		try {
			const newProj = await createProjectMutation.mutateAsync({
				name: trimmedName,
				ticket_id_prefix: prefix.trim().toUpperCase() || undefined,
				description: description.trim() || null,
				default_hourly_rate: hourlyRate,
			});
			onClose();
			navigate({
				to: "/ws/$workspaceId/p/$projectId",
				params: {
					workspaceId,
					projectId: newProj.id,
				},
			});
		} catch (err) {
			setError(
				err instanceof Error ? err.message : "Failed to create project.",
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
						Create Project
					</h1>
					<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] mt-1 [text-wrap:pretty]">
						Add a project to organize tickets and deliverables.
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
						htmlFor="proj-name"
						className="text-xs font-medium text-[var(--color-text-secondary)]"
					>
						Project Name *
					</label>
					<input
						ref={nameInputRef}
						id="proj-name"
						type="text"
						required
						placeholder="e.g. Core Web App"
						value={name}
						onChange={(e) => handleNameChange(e.target.value)}
						className="w-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-sm text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-3 py-2 rounded-lg outline-none focus:border-[var(--color-border-focus)] transition-colors"
					/>
				</div>

				<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
					<div className="flex flex-col gap-1.5 min-w-0">
						<label
							htmlFor="proj-prefix"
							className="text-xs font-medium text-[var(--color-text-secondary)]"
						>
							Ticket Prefix
						</label>
						<input
							id="proj-prefix"
							type="text"
							maxLength={6}
							placeholder="e.g. CORE"
							value={prefix}
							onChange={(e) => setPrefix(e.target.value.toUpperCase())}
							className="w-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-sm text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-3 py-2 rounded-lg outline-none focus:border-[var(--color-border-focus)] transition-colors font-mono uppercase"
						/>
					</div>

					<div className="flex flex-col gap-1.5 min-w-0">
						<label
							htmlFor="proj-rate"
							className="text-xs font-medium text-[var(--color-text-secondary)]"
						>
							Rate ($/hr)
						</label>
						<input
							id="proj-rate"
							type="number"
							min="0"
							step="1"
							placeholder={String(defaultRate)}
							value={rate}
							onChange={(e) => setRate(e.target.value)}
							className="w-full bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-sm text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-3 py-2 rounded-lg outline-none focus:border-[var(--color-border-focus)] transition-colors font-mono tabular-nums"
						/>
					</div>
				</div>

				<div className="flex flex-col gap-1.5">
					<label
						htmlFor="proj-desc"
						className="text-xs font-medium text-[var(--color-text-secondary)]"
					>
						Description (optional)
					</label>
					<textarea
						id="proj-desc"
						rows={2}
						placeholder="Project scope, objectives, or milestones…"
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
						disabled={createProjectMutation.isPending}
						className="h-8 px-4 text-xs font-medium rounded-md bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] transition-colors motion-safe:active:scale-[0.99] motion-safe:transition-[colors,transform] cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						{createProjectMutation.isPending ? "Creating…" : "Create Project"}
					</button>
				</div>
			</form>
		</ModalDialog>
	);
}
