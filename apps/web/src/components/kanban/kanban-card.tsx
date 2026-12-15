import {
	draggable,
	dropTargetForElements,
} from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import {
	attachClosestEdge,
	type Edge,
	extractClosestEdge,
} from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge";
import { Calendar } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import type { ProjectLabel, Task, TaskPriority, TaskStatus } from "#/lib/types";
import {
	PRIORITY_LABELS,
	PriorityIcon,
	STATUS_LABELS,
	StatusIcon,
	TASK_PRIORITIES,
	TASK_STATUSES,
} from "./task-icons";
import { type PopoverMenuOption, TopLayerSelect } from "./top-layer-select";

interface KanbanCardProps {
	task: Task;
	columnId: TaskStatus;
	labelsById: Map<string, ProjectLabel>;
	isActiveStint: boolean;
	onOpenDetails: (task: Task) => void;
	onMoveStatus: (task: Task, status: TaskStatus) => void;
	onUpdatePriority: (task: Task, priority: TaskPriority | null) => void;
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

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
});

function formatCalendarDate(dateStr: string): string {
	const [year, month, day] = dateStr.split("-").map(Number);
	if (!year || !month || !day) return dateStr;
	return SHORT_DATE_FORMATTER.format(new Date(Date.UTC(year, month - 1, day)));
}

function formatCreatedStamp(isoDate: string): string {
	const parsed = new Date(isoDate);
	if (Number.isNaN(parsed.getTime())) return "";
	return SHORT_DATE_FORMATTER.format(parsed);
}

function formatDateRange(
	startDate: string | null,
	targetDate: string | null,
): string | null {
	if (startDate && targetDate) {
		return `${formatCalendarDate(startDate)} – ${formatCalendarDate(targetDate)}`;
	}
	if (targetDate) {
		return `Due ${formatCalendarDate(targetDate)}`;
	}
	if (startDate) {
		return `Start ${formatCalendarDate(startDate)}`;
	}
	return null;
}

export const KanbanCard = memo(function KanbanCard({
	task,
	columnId,
	labelsById,
	isActiveStint,
	onOpenDetails,
	onMoveStatus,
	onUpdatePriority,
}: KanbanCardProps) {
	const ref = useRef<HTMLDivElement>(null);
	const [isDragging, setIsDragging] = useState(false);
	const [closestEdge, setClosestEdge] = useState<Edge | null>(null);

	useEffect(() => {
		const element = ref.current;
		if (!element) return;

		const cleanDraggable = draggable({
			element,
			getInitialData: () => ({
				type: "task",
				task,
				columnId,
			}),
			onDragStart: () => setIsDragging(true),
			onDrop: () => {
				setIsDragging(false);
				setClosestEdge(null);
			},
		});

		const cleanDropTarget = dropTargetForElements({
			element,
			canDrop: ({ source }) => source.data.type === "task",
			getData: ({ input }) =>
				attachClosestEdge(
					{
						type: "task",
						task,
						columnId,
					},
					{
						input,
						element,
						allowedEdges: ["top", "bottom"],
					},
				),
			onDragEnter: ({ self }) => {
				setClosestEdge(extractClosestEdge(self.data));
			},
			onDrag: ({ self }) => {
				setClosestEdge(extractClosestEdge(self.data));
			},
			onDragLeave: () => {
				setClosestEdge(null);
			},
			onDrop: () => {
				setClosestEdge(null);
			},
		});

		return () => {
			cleanDraggable();
			cleanDropTarget();
		};
	}, [task, columnId]);

	const currentStatusLabel = STATUS_LABELS[task.status];
	const currentPriorityLabel = task.priority
		? PRIORITY_LABELS[task.priority]
		: "No priority";
	const dateSummary = formatDateRange(task.start_date, task.target_date);
	const createdStamp = formatCreatedStamp(task.created_at);

	const resolvedLabels: ProjectLabel[] = [];
	for (const labelId of task.label_ids) {
		const found = labelsById.get(labelId);
		if (found) resolvedLabels.push(found);
	}

	return (
		<div className="relative group w-full">
			{closestEdge === "top" ? (
				<div className="absolute -top-1.5 inset-x-0 h-0.5 bg-[var(--color-text-heading)] rounded-full z-20 pointer-events-none" />
			) : null}

			<div
				ref={ref}
				className={`relative w-full bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-surface-hover)] border rounded-lg p-3 transition-[background-color,border-color,opacity,transform] duration-150 text-start flex flex-col gap-2 cursor-grab active:cursor-grabbing ${
					isActiveStint
						? "border-[var(--color-border-default)]"
						: "border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)]"
				} ${isDragging ? "opacity-30 motion-safe:scale-95 select-none" : "opacity-100"}`}
			>
				{/* Title Row */}
				<div className="w-full flex items-start justify-between gap-2 min-w-0">
					<button
						type="button"
						title={task.title}
						onClick={() => onOpenDetails(task)}
						className="min-w-0 flex items-start gap-2 text-start cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
					>
						<span className="mt-[3px] shrink-0">
							<StatusIcon status={task.status} className="w-3.5 h-3.5" />
						</span>
						<span className="text-[0.8125rem] leading-[1.35] font-medium text-[var(--color-text-body)] group-hover:text-[var(--color-text-heading)] line-clamp-2 break-words group-hover:underline [text-underline-position:from-font] [text-decoration-thickness:from-font]">
							{task.title}
						</span>
					</button>

					{isActiveStint ? (
						<span
							title="Active stint running"
							className="mt-1.5 w-2 h-2 rounded-full bg-[var(--color-text-heading)] motion-safe:animate-pulse shrink-0"
						>
							<span className="sr-only">Active stint running</span>
						</span>
					) : null}
				</div>

				{/* Optional Description */}
				{task.description ? (
					<p
						title={task.description}
						className="text-xs leading-[1.45] text-[var(--color-text-muted)] line-clamp-2 break-words [text-wrap:pretty]"
					>
						{task.description}
					</p>
				) : null}

				{/* Labels + Schedule Metadata */}
				{resolvedLabels.length > 0 || dateSummary ? (
					<div className="flex flex-wrap items-center gap-1.5">
						{resolvedLabels.map((label) => (
							<span
								key={label.id}
								className="px-1.5 py-0.5 rounded bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] text-[0.625rem] leading-[1.2] text-[var(--color-text-secondary)] max-w-[140px] truncate"
							>
								{label.name}
							</span>
						))}
						{dateSummary ? (
							<span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] font-mono tabular-nums text-[0.625rem] leading-[1.2] text-[var(--color-text-muted)]">
								<Calendar className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
								<span>{dateSummary}</span>
							</span>
						) : null}
					</div>
				) : null}

				{/* Bottom Metadata Row: Priority & Status Top-Layer Toggles + Created Date */}
				<div className="w-full flex items-center justify-between gap-2 pt-0.5">
					<div className="flex items-center gap-1 min-w-0">
						<TopLayerSelect<PriorityOptionValue>
							value={task.priority ?? "none"}
							options={PRIORITY_MENU_OPTIONS}
							onSelect={(val) =>
								onUpdatePriority(task, val === "none" ? null : val)
							}
							ariaLabel={`Priority: ${currentPriorityLabel}`}
							title={`Priority: ${currentPriorityLabel}`}
							align="start"
							menuWidthClass="w-36"
							triggerClassName="h-6 px-1.5 rounded-[5px] border border-[var(--color-border-subtle)] bg-[var(--color-bg-sunken)] hover:bg-[var(--color-bg-active)] hover:border-[var(--color-border-default)] text-[0.6875rem] leading-none text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] inline-flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
							triggerContent={
								<>
									<PriorityIcon priority={task.priority} className="w-3 h-3" />
									{task.priority ? (
										<span>{PRIORITY_LABELS[task.priority]}</span>
									) : null}
								</>
							}
						/>

						<TopLayerSelect<TaskStatus>
							value={task.status}
							options={STATUS_MENU_OPTIONS}
							onSelect={(nextStatus) => onMoveStatus(task, nextStatus)}
							ariaLabel={`Status: ${currentStatusLabel}`}
							title={`Status: ${currentStatusLabel}`}
							align="start"
							menuWidthClass="w-36"
							triggerClassName="h-6 px-1.5 rounded-[5px] border border-[var(--color-border-subtle)] bg-[var(--color-bg-sunken)] hover:bg-[var(--color-bg-active)] hover:border-[var(--color-border-default)] text-[0.6875rem] leading-none text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] inline-flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
							triggerContent={<span>{currentStatusLabel}</span>}
						/>
					</div>

					{createdStamp ? (
						<span className="font-mono tabular-nums text-[0.625rem] text-[var(--color-text-muted)] shrink-0">
							Created {createdStamp}
						</span>
					) : null}
				</div>
			</div>

			{closestEdge === "bottom" ? (
				<div className="absolute -bottom-1.5 inset-x-0 h-0.5 bg-[var(--color-text-heading)] rounded-full z-20 pointer-events-none" />
			) : null}
		</div>
	);
});
