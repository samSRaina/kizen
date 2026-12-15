import { monitorForElements } from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { extractClosestEdge } from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Tag, Trash2 } from "lucide-react";
import {
	lazy,
	Suspense,
	useCallback,
	useEffect,
	useMemo,
	useState,
} from "react";
import { useBoardQuery } from "#/lib/api/board";
import { useLabelsQuery } from "#/lib/api/labels";
import { queryKeys } from "#/lib/api/query-keys";
import {
	sortTasksByPosition,
	useMoveTaskMutation,
	useTasksQuery,
	useUpdateTaskDetailsMutation,
} from "#/lib/api/tasks";
import type {
	Project,
	ProjectLabel,
	Task,
	TaskPriority,
	TaskStatus,
} from "#/lib/types";
import { ActiveStintBar } from "./active-stint-bar";
import { KanbanColumn } from "./kanban-column";
import { TASK_STATUSES } from "./task-icons";

const CreateTaskModal = lazy(() => import("./create-task-modal"));
const TaskDetailModal = lazy(() => import("./task-detail-modal"));
const LabelsModal = lazy(() => import("./labels-modal"));
const TrashModal = lazy(() => import("./trash-modal"));

interface KanbanBoardProps {
	project: Project;
}

const PRIORITY_OPTIONS: readonly {
	value: TaskPriority | "all";
	label: string;
}[] = [
	{ value: "all", label: "All priorities" },
	{ value: "critical", label: "Critical" },
	{ value: "high", label: "High" },
	{ value: "medium", label: "Medium" },
	{ value: "low", label: "Low" },
];

const BOARD_SKELETON = (
	<div className="w-full flex items-start gap-3 overflow-x-auto pb-4 motion-safe:animate-pulse">
		{TASK_STATUSES.map((col) => (
			<div
				key={col.id}
				className="w-[276px] min-h-[420px] bg-[var(--color-bg-sunken)] rounded-xl p-2 shrink-0"
			/>
		))}
	</div>
);

function buildOptimisticMovedTasks(
	allTasks: Task[],
	draggedTask: Task,
	targetStatus: TaskStatus,
	insertIndex: number,
): Task[] {
	const destColumnTasks = sortTasksByPosition(
		allTasks.filter(
			(t) => t.status === targetStatus && t.id !== draggedTask.id,
		),
	);
	const prevNeighbor = destColumnTasks[insertIndex - 1];
	const nextNeighbor = destColumnTasks[insertIndex];

	let temporaryPosition: number;
	if (prevNeighbor && nextNeighbor) {
		temporaryPosition = Math.floor(
			(prevNeighbor.position + nextNeighbor.position) / 2,
		);
	} else if (prevNeighbor) {
		temporaryPosition = prevNeighbor.position + 1024;
	} else if (nextNeighbor) {
		temporaryPosition = nextNeighbor.position - 1024;
	} else {
		temporaryPosition = 1024;
	}

	const movingIntoProgress =
		targetStatus === "inprogress" && draggedTask.status !== "inprogress";

	return sortTasksByPosition(
		allTasks.map((t) => {
			if (t.id === draggedTask.id) {
				return {
					...t,
					status: targetStatus,
					position: temporaryPosition,
				};
			}
			if (movingIntoProgress && t.status === "inprogress") {
				return {
					...t,
					status: "todo",
				};
			}
			return t;
		}),
	);
}

export function KanbanBoard({ project }: KanbanBoardProps) {
	const queryClient = useQueryClient();

	const {
		data: tasks = [],
		isLoading,
		isError,
		error,
		refetch,
		isFetching,
	} = useTasksQuery(project.workspace_id, project.id);
	const { data: labels = [] } = useLabelsQuery(
		project.workspace_id,
		project.id,
	);
	const { data: board } = useBoardQuery();

	const { mutateAsync: updateTaskDetailsAsync } = useUpdateTaskDetailsMutation(
		project.workspace_id,
		project.id,
	);
	const { mutateAsync: moveTaskAsync } = useMoveTaskMutation(
		project.workspace_id,
		project.id,
	);

	const [searchQuery, setSearchQuery] = useState("");
	const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "all">(
		"all",
	);
	const [labelFilter, setLabelFilter] = useState<string>("all");
	const [actionError, setActionError] = useState<string | null>(null);

	const [createDefaultStatus, setCreateDefaultStatus] =
		useState<TaskStatus | null>(null);
	const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
	const [isLabelsOpen, setIsLabelsOpen] = useState(false);
	const [isTrashOpen, setIsTrashOpen] = useState(false);

	const tasksById = useMemo(
		() => new Map<string, Task>(tasks.map((t) => [t.id, t])),
		[tasks],
	);
	const labelsById = useMemo(
		() => new Map<string, ProjectLabel>(labels.map((l) => [l.id, l])),
		[labels],
	);

	const editingTask = editingTaskId
		? (tasksById.get(editingTaskId) ?? null)
		: null;

	const runMove = useCallback(
		async (
			draggedTask: Task,
			targetStatus: TaskStatus,
			beforeTaskId?: string,
			optimisticTasks?: Task[],
		) => {
			setActionError(null);
			try {
				await moveTaskAsync({
					taskId: draggedTask.id,
					status: targetStatus,
					beforeTaskId,
					operationId: crypto.randomUUID(),
					optimisticTasks,
				});
			} catch (err) {
				setActionError(
					err instanceof Error ? err.message : "Failed to move task.",
				);
			}
		},
		[moveTaskAsync],
	);

	useEffect(() => {
		const activeListKey = queryKeys.tasks.list(
			project.workspace_id,
			project.id,
			false,
		);

		return monitorForElements({
			onDrop({ source, location }) {
				const destination = location.current.dropTargets[0];
				if (!destination) return;

				const sourceData = source.data;
				if (sourceData.type !== "task") return;

				const draggedTask = sourceData.task as Task;
				const destinationData = destination.data;
				const currentTasks =
					queryClient.getQueryData<Task[]>(activeListKey) ?? [];

				if (destinationData.type === "task") {
					const targetTask = destinationData.task as Task;
					const targetStatus = destinationData.columnId as TaskStatus;
					const closestEdge = extractClosestEdge(destinationData);

					if (draggedTask.id === targetTask.id) return;

					const destWithoutDragged = sortTasksByPosition(
						currentTasks.filter(
							(t) => t.status === targetStatus && t.id !== draggedTask.id,
						),
					);
					const targetIndex = destWithoutDragged.findIndex(
						(t) => t.id === targetTask.id,
					);
					if (targetIndex === -1) return;

					const insertIndex =
						closestEdge === "bottom" ? targetIndex + 1 : targetIndex;

					if (draggedTask.status === targetStatus) {
						const originalCol = sortTasksByPosition(
							currentTasks.filter((t) => t.status === targetStatus),
						);
						const originalIndex = originalCol.findIndex(
							(t) => t.id === draggedTask.id,
						);
						if (originalIndex === insertIndex) return;
					}

					const beforeTaskId = destWithoutDragged[insertIndex]?.id;
					const optimisticTasks = buildOptimisticMovedTasks(
						currentTasks,
						draggedTask,
						targetStatus,
						insertIndex,
					);

					void runMove(
						draggedTask,
						targetStatus,
						beforeTaskId,
						optimisticTasks,
					);
					return;
				}

				if (destinationData.type === "column") {
					const targetStatus = destinationData.columnId as TaskStatus;
					const destWithoutDragged = sortTasksByPosition(
						currentTasks.filter(
							(t) => t.status === targetStatus && t.id !== draggedTask.id,
						),
					);

					if (draggedTask.status === targetStatus) {
						const originalCol = sortTasksByPosition(
							currentTasks.filter((t) => t.status === targetStatus),
						);
						if (originalCol[originalCol.length - 1]?.id === draggedTask.id) {
							return;
						}
					}

					const optimisticTasks = buildOptimisticMovedTasks(
						currentTasks,
						draggedTask,
						targetStatus,
						destWithoutDragged.length,
					);

					void runMove(draggedTask, targetStatus, undefined, optimisticTasks);
				}
			},
		});
	}, [queryClient, project.workspace_id, project.id, runMove]);

	const handleMoveStatus = useCallback(
		(task: Task, targetStatus: TaskStatus) => {
			const activeListKey = queryKeys.tasks.list(
				project.workspace_id,
				project.id,
				false,
			);
			const currentTasks =
				queryClient.getQueryData<Task[]>(activeListKey) ?? [];
			const destWithoutTask = currentTasks.filter(
				(t) => t.status === targetStatus && t.id !== task.id,
			);
			const optimisticTasks = buildOptimisticMovedTasks(
				currentTasks,
				task,
				targetStatus,
				destWithoutTask.length,
			);
			void runMove(task, targetStatus, undefined, optimisticTasks);
		},
		[queryClient, project.workspace_id, project.id, runMove],
	);

	const handleUpdatePriority = useCallback(
		async (task: Task, priority: TaskPriority | null) => {
			setActionError(null);
			try {
				await updateTaskDetailsAsync({
					taskId: task.id,
					data: { priority },
				});
			} catch (err) {
				setActionError(
					err instanceof Error ? err.message : "Failed to update priority.",
				);
			}
		},
		[updateTaskDetailsAsync],
	);

	const handleOpenDetails = useCallback((task: Task) => {
		setEditingTaskId(task.id);
	}, []);

	const handleRequestCreateTask = useCallback((status: TaskStatus) => {
		setCreateDefaultStatus(status);
	}, []);

	const { tasksByColumn, filteredCount } = useMemo(() => {
		const grouped: Record<TaskStatus, Task[]> = {
			backlog: [],
			todo: [],
			inprogress: [],
			done: [],
			canceled: [],
		};
		const normalizedSearch = searchQuery.trim().toLowerCase();
		let count = 0;

		for (const t of tasks) {
			if (priorityFilter !== "all" && t.priority !== priorityFilter) {
				continue;
			}
			if (labelFilter !== "all" && !t.label_ids.includes(labelFilter)) {
				continue;
			}
			if (normalizedSearch) {
				const matchesTitle = t.title.toLowerCase().includes(normalizedSearch);
				const matchesDesc = t.description
					.toLowerCase()
					.includes(normalizedSearch);
				if (!matchesTitle && !matchesDesc) {
					continue;
				}
			}
			grouped[t.status]?.push(t);
			count += 1;
		}

		return { tasksByColumn: grouped, filteredCount: count };
	}, [tasks, searchQuery, priorityFilter, labelFilter]);

	if (isLoading) {
		return BOARD_SKELETON;
	}

	if (isError) {
		return (
			<div className="w-full bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-6 text-center flex flex-col items-center gap-3">
				<p className="text-xs leading-[1.5] font-medium text-[var(--color-text-body)]">
					Could not load project tasks: {error?.message}
				</p>
				<button
					type="button"
					onClick={() => refetch()}
					className="h-8 px-3 rounded-md bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] text-xs font-medium text-[var(--color-text-heading)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
				>
					Retry
				</button>
			</div>
		);
	}

	return (
		<div className="w-full flex flex-col gap-4">
			{/* Active Stint Status Bar */}
			<ActiveStintBar tasksById={tasksById} />

			{/* Action / Conflict Alert */}
			{actionError ? (
				<div
					role="alert"
					aria-live="polite"
					className="px-3 py-2 rounded-lg bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-text)] text-xs flex items-center justify-between gap-2"
				>
					<span className="min-w-0 truncate">{actionError}</span>
					<button
						type="button"
						onClick={() => setActionError(null)}
						className="text-[0.6875rem] underline underline-offset-2 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						Dismiss
					</button>
				</div>
			) : null}

			{/* Top Controls Bar */}
			<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
				<div className="flex items-center gap-2 flex-wrap">
					<input
						type="text"
						name="taskSearch"
						autoComplete="off"
						aria-label="Search tasks"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
						placeholder="Search tasks…"
						className="h-8 px-3 rounded-md bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] focus-visible:bg-[var(--color-bg-elevated)] focus-visible:border-[var(--color-border-focus)] text-base sm:text-xs text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] outline-none transition-[background-color,border-color] w-full sm:w-52"
					/>

					<select
						name="priorityFilter"
						aria-label="Filter by priority"
						value={priorityFilter}
						onChange={(e) =>
							setPriorityFilter(e.target.value as TaskPriority | "all")
						}
						className="h-8 px-2.5 rounded-md bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-base sm:text-xs text-[var(--color-text-body)] outline-none focus-visible:border-[var(--color-border-focus)] cursor-pointer"
					>
						{PRIORITY_OPTIONS.map((opt) => (
							<option
								key={opt.value}
								value={opt.value}
								className="bg-[var(--color-bg-elevated)] text-[var(--color-text-body)]"
							>
								{opt.label}
							</option>
						))}
					</select>

					<select
						name="labelFilter"
						aria-label="Filter by label"
						value={labelFilter}
						onChange={(e) => setLabelFilter(e.target.value)}
						className="h-8 px-2.5 rounded-md bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-base sm:text-xs text-[var(--color-text-body)] outline-none focus-visible:border-[var(--color-border-focus)] cursor-pointer"
					>
						<option
							value="all"
							className="bg-[var(--color-bg-elevated)] text-[var(--color-text-body)]"
						>
							All labels
						</option>
						{labels.map((l) => (
							<option
								key={l.id}
								value={l.id}
								className="bg-[var(--color-bg-elevated)] text-[var(--color-text-body)]"
							>
								{l.name}
							</option>
						))}
					</select>
				</div>

				<div className="flex items-center gap-2 flex-wrap">
					<button
						type="button"
						onClick={() => handleRequestCreateTask("todo")}
						className="h-8 px-3 rounded-md bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] text-xs font-medium flex items-center gap-1.5 transition-[background-color,transform] motion-safe:active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						<Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
						<span>New task</span>
					</button>

					<button
						type="button"
						onClick={() => setIsLabelsOpen(true)}
						className="h-8 px-2.5 rounded-md bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-surface-hover)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-heading)] flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						<Tag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
						<span>Labels</span>
					</button>

					<button
						type="button"
						onClick={() => setIsTrashOpen(true)}
						className="h-8 px-2.5 rounded-md bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-surface-hover)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-heading)] flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						<Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
						<span>Trash</span>
					</button>

					<div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[var(--color-text-muted)]">
						{isFetching && !isLoading ? (
							<span
								aria-hidden="true"
								className="w-1.5 h-1.5 rounded-full bg-[var(--color-text-muted)] motion-safe:animate-pulse"
							/>
						) : null}
						<span className="h-8 px-2.5 rounded-md bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] flex items-center">
							{filteredCount} {filteredCount === 1 ? "task" : "tasks"}
						</span>
					</div>
				</div>
			</div>

			{/* Kanban Columns */}
			<div className="w-full overflow-x-auto overscroll-x-contain pb-4 flex items-start gap-3">
				{TASK_STATUSES.map((col) => (
					<KanbanColumn
						key={col.id}
						id={col.id}
						title={col.label}
						tasks={tasksByColumn[col.id]}
						labelsById={labelsById}
						activeTaskId={board?.task_id ?? null}
						onRequestCreateTask={handleRequestCreateTask}
						onOpenDetails={handleOpenDetails}
						onMoveStatus={handleMoveStatus}
						onUpdatePriority={handleUpdatePriority}
					/>
				))}
			</div>

			{/* Lazy-loaded Modals */}
			{createDefaultStatus !== null ? (
				<Suspense fallback={null}>
					<CreateTaskModal
						isOpen={createDefaultStatus !== null}
						onClose={() => setCreateDefaultStatus(null)}
						workspaceId={project.workspace_id}
						projectId={project.id}
						projectName={project.name}
						defaultStatus={createDefaultStatus}
						labels={labels}
					/>
				</Suspense>
			) : null}

			{editingTask ? (
				<Suspense fallback={null}>
					<TaskDetailModal
						task={editingTask}
						workspaceId={project.workspace_id}
						projectId={project.id}
						labels={labels}
						statuses={TASK_STATUSES}
						onMoveStatus={handleMoveStatus}
						onClose={() => setEditingTaskId(null)}
					/>
				</Suspense>
			) : null}

			{isLabelsOpen ? (
				<Suspense fallback={null}>
					<LabelsModal
						isOpen={isLabelsOpen}
						onClose={() => setIsLabelsOpen(false)}
						workspaceId={project.workspace_id}
						projectId={project.id}
						labels={labels}
					/>
				</Suspense>
			) : null}

			{isTrashOpen ? (
				<Suspense fallback={null}>
					<TrashModal
						isOpen={isTrashOpen}
						onClose={() => setIsTrashOpen(false)}
						workspaceId={project.workspace_id}
						projectId={project.id}
					/>
				</Suspense>
			) : null}
		</div>
	);
}
