import { dropTargetForElements } from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { Plus } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import type { ProjectLabel, Task, TaskPriority, TaskStatus } from "#/lib/types";
import { KanbanCard } from "./kanban-card";
import { StatusIcon } from "./task-icons";

interface KanbanColumnProps {
	id: TaskStatus;
	title: string;
	tasks: Task[];
	labelsById: Map<string, ProjectLabel>;
	activeTaskId?: string | null;
	onRequestCreateTask: (status: TaskStatus) => void;
	onOpenDetails: (task: Task) => void;
	onMoveStatus: (task: Task, status: TaskStatus) => void;
	onUpdatePriority: (task: Task, priority: TaskPriority | null) => void;
}

export const KanbanColumn = memo(function KanbanColumn({
	id,
	title,
	tasks,
	labelsById,
	activeTaskId,
	onRequestCreateTask,
	onOpenDetails,
	onMoveStatus,
	onUpdatePriority,
}: KanbanColumnProps) {
	const columnRef = useRef<HTMLDivElement>(null);
	const [isOver, setIsOver] = useState(false);

	useEffect(() => {
		const element = columnRef.current;
		if (!element) return;

		return dropTargetForElements({
			element,
			canDrop: ({ source }) => source.data.type === "task",
			getData: () => ({
				type: "column",
				columnId: id,
			}),
			onDragEnter: () => setIsOver(true),
			onDragLeave: () => setIsOver(false),
			onDrop: () => setIsOver(false),
		});
	}, [id]);

	return (
		<section
			ref={columnRef}
			aria-label={`${title} column`}
			className={`w-[276px] shrink-0 rounded-xl p-2 flex flex-col gap-2 min-h-[420px] transition-colors duration-150 ${
				isOver
					? "bg-[var(--color-bg-surface)] ring-1 ring-[var(--color-border-default)]"
					: "bg-[var(--color-bg-sunken)]"
			}`}
		>
			{/* Column Header */}
			<div className="flex items-center justify-between px-1.5 py-1 text-[var(--color-text-muted)]">
				<div className="flex items-center gap-2 min-w-0">
					<StatusIcon status={id} className="w-3.5 h-3.5" />
					<h2 className="text-xs leading-[1.25] font-medium text-[var(--color-text-primary)] truncate">
						{title}
					</h2>
					<span className="text-xs leading-none font-mono tabular-nums text-[var(--color-text-muted)]">
						{tasks.length}
					</span>
				</div>

				<button
					type="button"
					onClick={() => onRequestCreateTask(id)}
					title={`New task in ${title}`}
					aria-label={`New task in ${title}`}
					className="w-6 h-6 rounded-[6px] text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-active)] flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
				>
					<Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
				</button>
			</div>

			{/* Cards */}
			{tasks.length > 0 ? (
				<div className="flex flex-col gap-2 w-full">
					{tasks.map((task) => (
						<KanbanCard
							key={task.id}
							task={task}
							columnId={id}
							labelsById={labelsById}
							isActiveStint={activeTaskId === task.id}
							onOpenDetails={onOpenDetails}
							onMoveStatus={onMoveStatus}
							onUpdatePriority={onUpdatePriority}
						/>
					))}
				</div>
			) : null}
		</section>
	);
});
