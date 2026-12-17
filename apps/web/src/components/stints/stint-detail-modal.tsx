import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { ModalDialog } from "#/components/modals/modal-dialog";
import {
	useReviseStintMutation,
	useStintQuery,
	useStintRevisionsQuery,
} from "#/lib/api/stints";
import {
	durationMsBetween,
	formatDateTimeShort,
	formatDurationMs,
	fromLocalDateTimeInput,
	toLocalDateTimeInput,
} from "#/lib/format";
import type { Task } from "#/lib/types";

interface StintDetailModalProps {
	workspaceId: string;
	projectId: string;
	stintId: string | null;
	tasksById: Map<string, Task>;
	isReadOnly?: boolean;
	onClose: () => void;
}

export default function StintDetailModal({
	workspaceId,
	projectId,
	stintId,
	tasksById,
	isReadOnly = false,
	onClose,
}: StintDetailModalProps) {
	const titleId = useId();
	const reasonInputRef = useRef<HTMLInputElement>(null);

	const {
		data: stint,
		isLoading: isStintLoading,
		isError: isStintError,
		error: stintError,
		refetch: refetchStint,
	} = useStintQuery(workspaceId, projectId, stintId);

	const { data: revisions = [], isLoading: isRevisionsLoading } =
		useStintRevisionsQuery(workspaceId, projectId, stintId);

	const reviseMutation = useReviseStintMutation(
		workspaceId,
		projectId,
		stintId || "",
	);

	const [startedAt, setStartedAt] = useState("");
	const [endedAt, setEndedAt] = useState("");
	const [excluded, setExcluded] = useState(false);
	const [reason, setReason] = useState("");
	const [formError, setFormError] = useState<string | null>(null);
	const [formSuccess, setFormSuccess] = useState<string | null>(null);

	useEffect(() => {
		if (!stint) return;
		setStartedAt(toLocalDateTimeInput(stint.started_at));
		setEndedAt(toLocalDateTimeInput(stint.ended_at));
		setExcluded(stint.excluded);
		setReason("");
		setFormError(null);
	}, [stint]);

	useEffect(() => {
		if (!stintId) {
			setFormSuccess(null);
			setFormError(null);
		}
	}, [stintId]);

	const handleSubmitRevision = async (e: FormEvent) => {
		e.preventDefault();
		if (!stint || reviseMutation.isPending || isReadOnly) return;

		const trimmedReason = reason.trim();
		if (!trimmedReason) {
			setFormError("A reason is required for every revision.");
			reasonInputRef.current?.focus();
			return;
		}

		const startIso = fromLocalDateTimeInput(startedAt);
		const endIso = fromLocalDateTimeInput(endedAt);
		if (!startIso || !endIso) {
			setFormError("Valid start and end times are required.");
			return;
		}

		const startMs = Date.parse(startIso);
		const endMs = Date.parse(endIso);
		if (endMs > Date.now()) {
			setFormError("Revised end time cannot be in the future.");
			return;
		}
		if (!(excluded && startMs === endMs) && endMs <= startMs) {
			setFormError("End time must be after start time.");
			return;
		}

		setFormError(null);
		setFormSuccess(null);
		try {
			await reviseMutation.mutateAsync({
				expected_revision: stint.revision,
				started_at: startIso,
				ended_at: endIso,
				excluded,
				reason: trimmedReason,
			});
			setReason("");
			setFormSuccess("Revision recorded.");
		} catch (err) {
			setFormError(
				err instanceof Error ? err.message : "Failed to save revision.",
			);
		}
	};

	const linkedTask = stint?.task_id ? tasksById.get(stint.task_id) : undefined;
	const entryTitle = linkedTask
		? linkedTask.title
		: stint?.task_id
			? "Task entry"
			: "Project timer";
	const isCompleted = Boolean(stint?.ended_at);

	return (
		<ModalDialog
			isOpen={Boolean(stintId)}
			onClose={onClose}
			titleId={titleId}
			maxWidthClass="max-w-xl"
		>
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<div className="flex items-center gap-2 flex-wrap">
						<h1
							id={titleId}
							className="text-lg leading-[1.25] font-semibold text-[var(--color-text-heading)] tracking-[-0.015em] [text-wrap:balance]"
						>
							{stint ? entryTitle : "Stint details"}
						</h1>
						{stint ? (
							<>
								<span className="px-2 py-0.5 rounded-[5px] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-[0.6875rem] font-medium text-[var(--color-text-secondary)]">
									{stint.source === "manual" ? "Manual" : "Automatic"}
								</span>
								{stint.excluded ? (
									<span className="px-2 py-0.5 rounded-[5px] bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[0.6875rem] font-medium text-[var(--color-danger-text)]">
										Excluded
									</span>
								) : null}
							</>
						) : null}
					</div>
					{stint?.description ? (
						<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] mt-1 [text-wrap:pretty]">
							{stint.description}
						</p>
					) : null}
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

			{isStintLoading ? (
				<div className="flex flex-col gap-3 motion-safe:animate-pulse">
					<div className="h-16 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]" />
					<div className="h-28 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]" />
				</div>
			) : isStintError || !stint ? (
				<div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-5 text-center flex flex-col items-center gap-2">
					<p className="text-xs text-[var(--color-text-body)]">
						{stintError?.message || "Could not load stint details."}
					</p>
					<button
						type="button"
						onClick={() => void refetchStint()}
						className="h-7 px-2.5 rounded-md text-xs text-[var(--color-text-heading)] bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						Retry
					</button>
				</div>
			) : (
				<div className="flex flex-col gap-5 max-h-[70dvh] overflow-y-auto pr-0.5">
					{/* Recorded vs Effective Interval */}
					<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
						<div className="p-3 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] flex flex-col gap-1">
							<span className="text-[0.6875rem] font-medium text-[var(--color-text-muted)]">
								Original recording
							</span>
							<span className="text-xs font-mono tabular-nums text-[var(--color-text-body)]">
								{formatDateTimeShort(stint.original_start)} →{" "}
								{stint.original_end
									? formatDateTimeShort(stint.original_end)
									: "Running"}
							</span>
							<span className="text-[0.6875rem] font-mono tabular-nums text-[var(--color-text-muted)]">
								{stint.original_end
									? formatDurationMs(
											durationMsBetween(
												stint.original_start,
												stint.original_end,
											),
										)
									: "In progress"}
							</span>
						</div>

						<div className="p-3 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] flex flex-col gap-1">
							<div className="flex items-center justify-between gap-2">
								<span className="text-[0.6875rem] font-medium text-[var(--color-text-muted)]">
									Effective interval
								</span>
								<span className="text-[0.6875rem] font-mono tabular-nums text-[var(--color-text-muted)]">
									Rev {stint.revision}
								</span>
							</div>
							<span className="text-xs font-mono tabular-nums text-[var(--color-text-heading)]">
								{formatDateTimeShort(stint.started_at)} →{" "}
								{stint.ended_at
									? formatDateTimeShort(stint.ended_at)
									: "Running"}
							</span>
							<span className="text-[0.6875rem] font-mono tabular-nums text-[var(--color-text-secondary)]">
								{stint.ended_at
									? formatDurationMs(
											durationMsBetween(stint.started_at, stint.ended_at),
										)
									: "Active timer"}
							</span>
						</div>
					</div>

					{/* Revision Form */}
					{!isCompleted ? (
						<div className="p-3 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-muted)]">
							Stop this active stint before recording revisions or excluding it.
						</div>
					) : isReadOnly ? (
						<div className="p-3 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-muted)]">
							Parent project or workspace is archived. Revisions are locked.
						</div>
					) : (
						<form
							onSubmit={handleSubmitRevision}
							className="p-3.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] flex flex-col gap-3"
						>
							<div className="flex items-center justify-between gap-2">
								<h2 className="text-xs font-medium text-[var(--color-text-heading)]">
									Revise entry
								</h2>
								{formSuccess ? (
									<span className="text-[0.6875rem] text-[var(--color-text-secondary)]">
										{formSuccess}
									</span>
								) : null}
							</div>

							{formError ? (
								<div
									role="alert"
									aria-live="polite"
									className="p-2.5 rounded-md bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-text)] text-xs leading-[1.4]"
								>
									{formError}
								</div>
							) : null}

							<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
								<div className="flex flex-col gap-1 min-w-0">
									<label
										htmlFor="revise-stint-start"
										className="text-[0.6875rem] font-medium text-[var(--color-text-muted)]"
									>
										Start
									</label>
									<input
										id="revise-stint-start"
										name="startedAt"
										type="datetime-local"
										required
										value={startedAt}
										onChange={(e) => setStartedAt(e.target.value)}
										className="w-full h-8 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-xs font-mono tabular-nums text-[var(--color-text-body)] px-2 rounded-md outline-none focus-visible:border-[var(--color-border-focus)]"
									/>
								</div>

								<div className="flex flex-col gap-1 min-w-0">
									<label
										htmlFor="revise-stint-end"
										className="text-[0.6875rem] font-medium text-[var(--color-text-muted)]"
									>
										End
									</label>
									<input
										id="revise-stint-end"
										name="endedAt"
										type="datetime-local"
										required
										value={endedAt}
										onChange={(e) => setEndedAt(e.target.value)}
										className="w-full h-8 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-xs font-mono tabular-nums text-[var(--color-text-body)] px-2 rounded-md outline-none focus-visible:border-[var(--color-border-focus)]"
									/>
								</div>
							</div>

							<label className="inline-flex items-center gap-2 text-xs text-[var(--color-text-secondary)] cursor-pointer select-none w-fit">
								<input
									type="checkbox"
									checked={excluded}
									onChange={(e) => setExcluded(e.target.checked)}
									className="rounded border-[var(--color-border-default)] bg-[var(--color-bg-canvas)] accent-[var(--color-cta-bg)] cursor-pointer"
								/>
								<span>Exclude this entry from effective time</span>
							</label>

							<div className="flex flex-col gap-1">
								<label
									htmlFor="revise-stint-reason"
									className="text-[0.6875rem] font-medium text-[var(--color-text-muted)]"
								>
									Reason *
								</label>
								<input
									ref={reasonInputRef}
									id="revise-stint-reason"
									name="reason"
									type="text"
									required
									placeholder="Explain why this interval or exclusion changed…"
									value={reason}
									onChange={(e) => {
										setReason(e.target.value);
										if (formError) setFormError(null);
									}}
									className="w-full h-8 bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-xs text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-2.5 rounded-md outline-none focus-visible:border-[var(--color-border-focus)]"
								/>
							</div>

							<div className="flex justify-end pt-1">
								<button
									type="submit"
									disabled={reviseMutation.isPending}
									className="h-7 px-3 rounded-md bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] text-xs font-medium transition-colors motion-safe:active:scale-[0.99] cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
								>
									{reviseMutation.isPending ? "Saving…" : "Save revision"}
								</button>
							</div>
						</form>
					)}

					{/* Audit History */}
					<div className="flex flex-col gap-2">
						<div className="flex items-center justify-between">
							<h2 className="text-xs font-medium text-[var(--color-text-secondary)]">
								Revision history
							</h2>
							<span className="text-[0.6875rem] font-mono tabular-nums text-[var(--color-text-muted)]">
								{revisions.length}{" "}
								{revisions.length === 1 ? "revision" : "revisions"}
							</span>
						</div>

						{isRevisionsLoading ? (
							<div className="h-14 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] motion-safe:animate-pulse" />
						) : revisions.length === 0 ? (
							<div className="p-3.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-muted)]">
								No revisions recorded. Original entry is unchanged.
							</div>
						) : (
							<ul className="divide-y divide-[var(--color-border-hairline)] border border-[var(--color-border-subtle)] rounded-lg bg-[var(--color-bg-surface)]">
								{revisions.map((rev) => (
									<li
										key={rev.revision}
										className="px-3.5 py-2.5 flex flex-col gap-1"
									>
										<div className="flex items-center justify-between gap-2">
											<div className="flex items-center gap-2 min-w-0">
												<span className="text-[0.6875rem] font-mono tabular-nums font-medium text-[var(--color-text-heading)]">
													Rev {rev.revision}
												</span>
												<span
													className={`px-1.5 py-0.5 rounded text-[0.625rem] font-medium ${
														rev.excluded
															? "bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] border border-[var(--color-danger-border)]"
															: "bg-[var(--color-bg-elevated)] text-[var(--color-text-secondary)] border border-[var(--color-border-subtle)]"
													}`}
												>
													{rev.excluded ? "Excluded" : "Active"}
												</span>
											</div>
											<span className="text-[0.6875rem] font-mono tabular-nums text-[var(--color-text-muted)] shrink-0">
												{formatDateTimeShort(rev.changed_at)}
											</span>
										</div>
										<p className="text-xs text-[var(--color-text-body)] break-words">
											{rev.reason}
										</p>
										<span className="text-[0.6875rem] font-mono tabular-nums text-[var(--color-text-muted)]">
											{formatDateTimeShort(rev.started_at)} →{" "}
											{formatDateTimeShort(rev.ended_at)} (
											{formatDurationMs(
												durationMsBetween(rev.started_at, rev.ended_at),
											)}
											)
										</span>
									</li>
								))}
							</ul>
						)}
					</div>
				</div>
			)}
		</ModalDialog>
	);
}
