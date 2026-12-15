import {
	Box,
	Calendar,
	Check,
	ChevronRight,
	Maximize2,
	Minimize2,
	Plus,
	Tag,
	X,
} from "lucide-react";
import {
	type CSSProperties,
	type FormEvent,
	type KeyboardEvent,
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import { ModalDialog } from "#/components/modals/modal-dialog";
import { useCreateLabelMutation } from "#/lib/api/labels";
import { useCreateTaskMutation } from "#/lib/api/tasks";
import type { ProjectLabel, TaskPriority, TaskStatus } from "#/lib/types";
import {
	PRIORITY_LABELS,
	PriorityIcon,
	STATUS_LABELS,
	StatusIcon,
	TASK_PRIORITIES,
	TASK_STATUSES,
} from "./task-icons";
import { type PopoverMenuOption, TopLayerSelect } from "./top-layer-select";

interface CreateTaskModalProps {
	isOpen: boolean;
	onClose: () => void;
	workspaceId: string;
	projectId: string;
	projectName: string;
	defaultStatus: TaskStatus;
	labels: ProjectLabel[];
}

type PriorityOptionValue = "none" | TaskPriority;

const STATUS_MENU_OPTIONS: readonly PopoverMenuOption<TaskStatus>[] =
	TASK_STATUSES.map((s) => ({
		value: s.id,
		label: s.label,
		icon: <StatusIcon status={s.id} className="w-3.5 h-3.5" />,
	}));

const PRIORITY_MENU_OPTIONS: readonly PopoverMenuOption<PriorityOptionValue>[] =
	TASK_PRIORITIES.map((p) => ({
		value: p.id ?? "none",
		label: p.label,
		icon: <PriorityIcon priority={p.id} className="w-3.5 h-3.5" />,
	}));

const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
});

function formatShortDate(dateStr: string): string {
	const [year, month, day] = dateStr.split("-").map(Number);
	if (!year || !month || !day) return dateStr;
	return DATE_FORMATTER.format(new Date(Date.UTC(year, month - 1, day)));
}

function formatDatesPill(startDate: string, targetDate: string): string {
	if (startDate && targetDate) {
		return `${formatShortDate(startDate)} – ${formatShortDate(targetDate)}`;
	}
	if (startDate) return `Start ${formatShortDate(startDate)}`;
	if (targetDate) return `Target ${formatShortDate(targetDate)}`;
	return "Dates";
}

function supportsNativePopover(): boolean {
	return (
		typeof HTMLElement !== "undefined" &&
		Object.hasOwn(HTMLElement.prototype, "popover")
	);
}

function supportsPositionArea(): boolean {
	return (
		typeof CSS !== "undefined" &&
		typeof CSS.supports === "function" &&
		CSS.supports("position-area: block-end")
	);
}

export default function CreateTaskModal({
	isOpen,
	onClose,
	workspaceId,
	projectId,
	projectName,
	defaultStatus,
	labels,
}: CreateTaskModalProps) {
	const titleId = useId();
	const rawId = titleId.replace(/[^a-zA-Z0-9_-]/g, "");
	const labelsPopoverId = `create-task-labels-${rawId}`;
	const labelsAnchorName = `--create-labels-${rawId}`;
	const datesPopoverId = `create-task-dates-${rawId}`;
	const datesAnchorName = `--create-dates-${rawId}`;

	const titleInputRef = useRef<HTMLInputElement>(null);
	const labelsTriggerRef = useRef<HTMLButtonElement>(null);
	const labelsPopoverRef = useRef<HTMLDivElement>(null);
	const datesTriggerRef = useRef<HTMLButtonElement>(null);
	const datesPopoverRef = useRef<HTMLDivElement>(null);

	const createTaskMutation = useCreateTaskMutation(workspaceId, projectId);
	const createLabelMutation = useCreateLabelMutation(workspaceId, projectId);

	const [isExpanded, setIsExpanded] = useState(false);
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [status, setStatus] = useState<TaskStatus>(defaultStatus);
	const [priority, setPriority] = useState<TaskPriority | null>(null);
	const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);
	const [startDate, setStartDate] = useState("");
	const [targetDate, setTargetDate] = useState("");
	const [newLabelName, setNewLabelName] = useState("");
	const [createMore, setCreateMore] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (isOpen) {
			setTitle("");
			setDescription("");
			setStatus(defaultStatus);
			setPriority(null);
			setSelectedLabelIds([]);
			setStartDate("");
			setTargetDate("");
			setNewLabelName("");
			setError(null);
			setIsExpanded(false);
		}
	}, [isOpen, defaultStatus]);

	const selectedLabelSet = useMemo(
		() => new Set(selectedLabelIds),
		[selectedLabelIds],
	);

	const positionFallback = useCallback(
		(trigger: HTMLElement | null, popover: HTMLElement | null) => {
			if (!trigger || !popover || supportsPositionArea()) return;
			const tr = trigger.getBoundingClientRect();
			const pr = popover.getBoundingClientRect();
			const margin = 8;
			const gap = 6;
			const left = Math.max(
				margin,
				Math.min(window.innerWidth - pr.width - margin, tr.left),
			);
			const top =
				tr.bottom + gap + pr.height + margin <= window.innerHeight
					? tr.bottom + gap
					: Math.max(margin, tr.top - gap - pr.height);
			popover.style.left = `${left}px`;
			popover.style.top = `${top}px`;
		},
		[],
	);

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

	const submitTask = async () => {
		if (createTaskMutation.isPending) return;
		const trimmedTitle = title.trim();
		if (!trimmedTitle) {
			setError("Task title is required.");
			titleInputRef.current?.focus();
			return;
		}
		if (startDate && targetDate && targetDate < startDate) {
			setError("Target date must be on or after start date.");
			return;
		}

		setError(null);
		try {
			await createTaskMutation.mutateAsync({
				title: trimmedTitle,
				description: description.trim(),
				status,
				priority,
				start_date: startDate || null,
				target_date: targetDate || null,
				label_ids: selectedLabelIds,
			});

			if (createMore) {
				setTitle("");
				setDescription("");
				setStartDate("");
				setTargetDate("");
				requestAnimationFrame(() => titleInputRef.current?.focus());
			} else {
				onClose();
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to create task.");
		}
	};

	const handleSubmit = (e: FormEvent) => {
		e.preventDefault();
		void submitTask();
	};

	const handleFieldShortcut = (
		e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
	) => {
		if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
			e.preventDefault();
			void submitTask();
		}
	};

	const labelsSummary = useMemo(() => {
		if (selectedLabelIds.length === 0) return "Labels";
		const first = labels.find((l) => l.id === selectedLabelIds[0]);
		if (selectedLabelIds.length === 1 && first) return first.name;
		return `${selectedLabelIds.length} labels`;
	}, [labels, selectedLabelIds]);

	const datesSummary = formatDatesPill(startDate, targetDate);

	return (
		<ModalDialog
			isOpen={isOpen}
			onClose={onClose}
			titleId={titleId}
			initialFocusRef={titleInputRef}
			maxWidthClass={isExpanded ? "max-w-3xl" : "max-w-[600px]"}
			unpadded
		>
			<form onSubmit={handleSubmit} className="flex flex-col">
				{/* Top Breadcrumb & Window Controls Bar */}
				<div className="px-4 pt-3.5 pb-2 flex items-center justify-between gap-3">
					<div className="flex items-center gap-1.5 min-w-0 text-xs">
						<span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] font-medium min-w-0 max-w-[180px]">
							<Box className="w-3 h-3 shrink-0" aria-hidden="true" />
							<span className="truncate">{projectName}</span>
						</span>
						<ChevronRight
							className="w-3.5 h-3.5 shrink-0 text-[var(--color-text-muted)]"
							aria-hidden="true"
						/>
						<h1
							id={titleId}
							className="text-xs font-medium text-[var(--color-text-heading)] shrink-0"
						>
							New task
						</h1>
					</div>

					<div className="flex items-center gap-1 shrink-0">
						<button
							type="button"
							onClick={() => setIsExpanded((prev) => !prev)}
							aria-label={isExpanded ? "Collapse dialog" : "Expand dialog"}
							title={isExpanded ? "Collapse dialog" : "Expand dialog"}
							className="w-7 h-7 rounded-[6px] text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							{isExpanded ? (
								<Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
							) : (
								<Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
							)}
						</button>
						<button
							type="button"
							onClick={onClose}
							aria-label="Close dialog"
							title="Close"
							className="w-7 h-7 rounded-[6px] text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							<X className="w-3.5 h-3.5" aria-hidden="true" />
						</button>
					</div>
				</div>

				{/* Borderless Title & Description Canvas */}
				<div className="px-4 pt-1 pb-3 flex flex-col gap-1.5">
					<input
						ref={titleInputRef}
						id="create-task-title"
						name="title"
						type="text"
						autoComplete="off"
						aria-label="Task title"
						placeholder="Task title…"
						value={title}
						onChange={(e) => {
							setTitle(e.target.value);
							if (error) setError(null);
						}}
						onKeyDown={handleFieldShortcut}
						className="w-full bg-transparent border-0 text-base sm:text-[1.0625rem] leading-[1.35] font-medium text-[var(--color-text-heading)] placeholder:text-[var(--color-text-muted)] px-1.5 -mx-1.5 py-1 rounded-md outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)]/50"
					/>

					<textarea
						id="create-task-description"
						name="description"
						autoComplete="off"
						aria-label="Task description"
						placeholder="Add description…"
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						onKeyDown={handleFieldShortcut}
						rows={isExpanded ? 6 : 3}
						className="w-full bg-transparent border-0 field-sizing-content text-base sm:text-[0.875rem] leading-[1.5] text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-1.5 -mx-1.5 py-1 rounded-md outline-none resize-none focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)]/50"
					/>
				</div>

				{/* Metadata Pill Bar (OpenAPI-backed controls only) */}
				<div className="px-4 pb-3.5 flex flex-wrap items-center gap-1.5">
					<TopLayerSelect<TaskStatus>
						value={status}
						options={STATUS_MENU_OPTIONS}
						onSelect={setStatus}
						ariaLabel={`Status: ${STATUS_LABELS[status]}`}
						title="Task status"
						align="start"
						menuWidthClass="w-40"
						triggerClassName="h-7 px-2.5 rounded-[6px] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-surface-hover)] hover:border-[var(--color-border-default)] text-xs font-medium text-[var(--color-text-primary)] flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
						triggerContent={
							<>
								<StatusIcon status={status} className="w-3.5 h-3.5" />
								<span>{STATUS_LABELS[status]}</span>
							</>
						}
					/>

					<TopLayerSelect<PriorityOptionValue>
						value={priority ?? "none"}
						options={PRIORITY_MENU_OPTIONS}
						onSelect={(val) => setPriority(val === "none" ? null : val)}
						ariaLabel={`Priority: ${priority ? PRIORITY_LABELS[priority] : "No priority"}`}
						title="Task priority"
						align="start"
						menuWidthClass="w-40"
						triggerClassName="h-7 px-2.5 rounded-[6px] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-surface-hover)] hover:border-[var(--color-border-default)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
						triggerContent={
							<>
								<PriorityIcon priority={priority} className="w-3.5 h-3.5" />
								<span>{priority ? PRIORITY_LABELS[priority] : "Priority"}</span>
							</>
						}
					/>

					{/* Labels Multi-Select Popover */}
					<div className="relative inline-flex">
						<button
							ref={labelsTriggerRef}
							type="button"
							popoverTarget={labelsPopoverId}
							onClick={() => {
								if (!supportsNativePopover()) {
									const el = labelsPopoverRef.current;
									if (el) {
										const nextOpen = el.dataset.open !== "true";
										el.dataset.open = nextOpen ? "true" : "false";
										if (nextOpen) {
											requestAnimationFrame(() =>
												positionFallback(labelsTriggerRef.current, el),
											);
										}
									}
								}
							}}
							aria-label={`Labels: ${labelsSummary}`}
							style={{ anchorName: labelsAnchorName } as CSSProperties}
							className="h-7 px-2.5 rounded-[6px] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-surface-hover)] hover:border-[var(--color-border-default)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							<Tag className="w-3 h-3 shrink-0" aria-hidden="true" />
							<span className="truncate max-w-[120px]">{labelsSummary}</span>
						</button>

						<div
							ref={labelsPopoverRef}
							id={labelsPopoverId}
							role="dialog"
							aria-label="Select task labels"
							popover="auto"
							onToggle={(e) => {
								if (e.newState === "open") {
									positionFallback(
										labelsTriggerRef.current,
										labelsPopoverRef.current,
									);
								}
							}}
							onKeyDown={(e) => {
								if (e.key === "Escape") {
									e.stopPropagation();
									labelsPopoverRef.current?.hidePopover?.();
									if (labelsPopoverRef.current) {
										labelsPopoverRef.current.dataset.open = "false";
									}
									labelsTriggerRef.current?.focus();
								}
							}}
							style={{ positionAnchor: labelsAnchorName } as CSSProperties}
							className="kizen-popover w-56 flex-col rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] shadow-[0_16px_40px_rgba(0,0,0,0.55)] p-2 z-50 text-xs gap-2 overscroll-contain"
						>
							{labels.length > 0 ? (
								<div className="flex flex-col gap-0.5 max-h-40 overflow-y-auto">
									{labels.map((label) => {
										const checked = selectedLabelSet.has(label.id);
										return (
											<button
												key={label.id}
												type="button"
												onClick={() => toggleLabel(label.id)}
												aria-pressed={checked}
												className={`w-full h-7 px-2 rounded-[5px] flex items-center justify-between gap-2 text-start transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)] ${
													checked
														? "bg-[var(--color-bg-active)] text-[var(--color-text-heading)] font-medium"
														: "text-[var(--color-text-muted)] hover:bg-[var(--color-bg-hover-tint)] hover:text-[var(--color-text-primary)]"
												}`}
											>
												<span className="truncate">{label.name}</span>
												{checked ? (
													<Check
														className="w-3 h-3 shrink-0 text-[var(--color-text-heading)]"
														aria-hidden="true"
													/>
												) : null}
											</button>
										);
									})}
								</div>
							) : (
								<p className="px-1 text-[0.6875rem] text-[var(--color-text-muted)]">
									No labels yet
								</p>
							)}

							<div className="pt-1.5 border-t border-[var(--color-border-hairline)] flex items-center gap-1">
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
									placeholder="New label…"
									className="flex-1 min-w-0 h-7 px-2 rounded-[5px] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] text-base sm:text-xs text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] outline-none focus-visible:border-[var(--color-border-focus)]"
								/>
								<button
									type="button"
									onClick={() => void handleQuickCreateLabel()}
									disabled={
										!newLabelName.trim() || createLabelMutation.isPending
									}
									aria-label="Add label"
									className="w-7 h-7 rounded-[5px] bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] text-[var(--color-text-heading)] disabled:opacity-40 flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
								>
									<Plus className="w-3.5 h-3.5" aria-hidden="true" />
								</button>
							</div>
						</div>
					</div>

					{/* Start / Target Dates Popover */}
					<div className="relative inline-flex">
						<button
							ref={datesTriggerRef}
							type="button"
							popoverTarget={datesPopoverId}
							onClick={() => {
								if (!supportsNativePopover()) {
									const el = datesPopoverRef.current;
									if (el) {
										const nextOpen = el.dataset.open !== "true";
										el.dataset.open = nextOpen ? "true" : "false";
										if (nextOpen) {
											requestAnimationFrame(() =>
												positionFallback(datesTriggerRef.current, el),
											);
										}
									}
								}
							}}
							aria-label={`Schedule: ${datesSummary}`}
							style={{ anchorName: datesAnchorName } as CSSProperties}
							className="h-7 px-2.5 rounded-[6px] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-surface-hover)] hover:border-[var(--color-border-default)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							<Calendar className="w-3 h-3 shrink-0" aria-hidden="true" />
							<span className="font-mono tabular-nums">{datesSummary}</span>
						</button>

						<div
							ref={datesPopoverRef}
							id={datesPopoverId}
							role="dialog"
							aria-label="Select start and target dates"
							popover="auto"
							onToggle={(e) => {
								if (e.newState === "open") {
									positionFallback(
										datesTriggerRef.current,
										datesPopoverRef.current,
									);
								}
							}}
							onKeyDown={(e) => {
								if (e.key === "Escape") {
									e.stopPropagation();
									datesPopoverRef.current?.hidePopover?.();
									if (datesPopoverRef.current) {
										datesPopoverRef.current.dataset.open = "false";
									}
									datesTriggerRef.current?.focus();
								}
							}}
							style={{ positionAnchor: datesAnchorName } as CSSProperties}
							className="kizen-popover w-60 flex-col rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] shadow-[0_16px_40px_rgba(0,0,0,0.55)] p-2.5 z-50 text-xs gap-2.5 overscroll-contain"
						>
							<div className="flex flex-col gap-1">
								<label
									htmlFor="create-task-start"
									className="text-[0.6875rem] font-medium text-[var(--color-text-secondary)]"
								>
									Start date
								</label>
								<input
									id="create-task-start"
									name="startDate"
									type="date"
									value={startDate}
									onChange={(e) => setStartDate(e.target.value)}
									className="w-full h-8 px-2 rounded-[5px] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] font-mono tabular-nums text-base sm:text-xs text-[var(--color-text-body)] outline-none focus-visible:border-[var(--color-border-focus)]"
								/>
							</div>

							<div className="flex flex-col gap-1">
								<label
									htmlFor="create-task-target"
									className="text-[0.6875rem] font-medium text-[var(--color-text-secondary)]"
								>
									Target date
								</label>
								<input
									id="create-task-target"
									name="targetDate"
									type="date"
									min={startDate || undefined}
									value={targetDate}
									onChange={(e) => setTargetDate(e.target.value)}
									className="w-full h-8 px-2 rounded-[5px] bg-[var(--color-bg-canvas)] border border-[var(--color-border-subtle)] font-mono tabular-nums text-base sm:text-xs text-[var(--color-text-body)] outline-none focus-visible:border-[var(--color-border-focus)]"
								/>
							</div>

							{startDate || targetDate ? (
								<button
									type="button"
									onClick={() => {
										setStartDate("");
										setTargetDate("");
									}}
									className="h-7 px-2 rounded-[5px] text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-hover-tint)] text-start transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
								>
									Clear dates
								</button>
							) : null}
						</div>
					</div>
				</div>

				{/* Footer Divider + Error / Create more toggle + Primary CTA */}
				<div className="px-4 py-3 border-t border-[var(--color-border-hairline)] flex flex-wrap items-center justify-between gap-3">
					<div className="min-w-0 flex-1">
						{error ? (
							<p
								role="alert"
								aria-live="polite"
								className="text-xs text-[var(--color-danger-text)] truncate"
							>
								{error}
							</p>
						) : null}
					</div>

					<div className="flex items-center gap-3 ms-auto shrink-0">
						<button
							type="button"
							role="switch"
							aria-checked={createMore}
							onClick={() => setCreateMore((prev) => !prev)}
							className="inline-flex items-center gap-2 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer py-1 rounded-md focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							<span
								aria-hidden="true"
								className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors ${
									createMore
										? "bg-[var(--color-cta-bg)] justify-end"
										: "bg-[var(--color-bg-active-hover)] justify-start"
								}`}
							>
								<span
									className={`w-3 h-3 rounded-full transition-transform ${
										createMore
											? "bg-[var(--color-cta-text)]"
											: "bg-[var(--color-text-secondary)]"
									}`}
								/>
							</span>
							<span>Create more</span>
						</button>

						<button
							type="submit"
							disabled={createTaskMutation.isPending}
							className="h-8 px-3.5 rounded-[6px] bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] text-xs font-medium transition-[background-color,transform] motion-safe:active:scale-[0.99] cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							{createTaskMutation.isPending ? "Creating…" : "Create task"}
						</button>
					</div>
				</div>
			</form>
		</ModalDialog>
	);
}
