import { monitorForElements } from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { extractClosestEdge } from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { queryKeys } from "#/lib/api/query-keys";
import {
	useCreateTaskMutation,
	useReorderTaskMutation,
	useTasksQuery,
	useUpdateTaskMutation,
} from "#/lib/api/tasks";
import type { Project, Task, TaskStatus, TaskType } from "#/lib/types";
import { KanbanColumn } from "./kanban-column";

interface KanbanBoardProps {
	project: Project;
}

const COLUMNS: { id: TaskStatus; title: string }[] = [
	{ id: "backlog", title: "Backlog" },
	{ id: "progress", title: "In Progress" },
	{ id: "paused", title: "Paused" },
	{ id: "review", title: "In Review" },
	{ id: "done", title: "Done" },
];

const TASK_TYPE_FILTERS = ["all", "feature", "bug", "task"] as const;

const BOARD_SKELETON = (
	<div className="w-full flex items-start gap-3.5 overflow-x-auto pb-4 motion-safe:animate-pulse">
		{COLUMNS.map((col) => (
			<div
				key={col.id}
				className="w-[280px] h-[320px] bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] rounded-lg p-3 shrink-0"
			/>
		))}
	</div>
);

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

	const { mutate: createTask } = useCreateTaskMutation(
		project.workspace_id,
		project.id,
	);
	const { mutate: updateTask } = useUpdateTaskMutation(
		project.workspace_id,
		project.id,
	);
	const { mutate: reorderTask } = useReorderTaskMutation(
		project.workspace_id,
		project.id,
	);

	const [searchQuery, setSearchQuery] = useState("");
	const [typeFilter, setTypeFilter] = useState<TaskType | "all">("all");

	// Pragmatic Drag and Drop monitor across all cards and columns
	useEffect(() => {
		const listQueryKey = queryKeys.tasks.list(project.workspace_id, project.id);

		return monitorForElements({
			onDrop({ source, location }) {
				const destination = location.current.dropTargets[0];
				if (!destination) return;

				const sourceData = source.data;
				if (sourceData.type !== "ticket") return;

				const draggedTask = sourceData.ticket as Task;
				const destinationData = destination.data;

				// Case 1: Dropped onto another ticket card
				if (destinationData.type === "ticket") {
					const targetTask = destinationData.ticket as Task;
					const targetColumnId = destinationData.columnId as TaskStatus;
					const closestEdge = extractClosestEdge(destinationData);

					if (draggedTask.id === targetTask.id) return;

					queryClient.setQueryData<Task[]>(listQueryKey, (prev = []) => {
						const filtered = prev.filter((t) => t.id !== draggedTask.id);
						const updatedTask: Task = {
							...draggedTask,
							status: targetColumnId,
							updated_at: new Date().toISOString(),
						};

						const targetIndex = filtered.findIndex(
							(t) => t.id === targetTask.id,
						);
						if (targetIndex === -1) {
							return [...filtered, updatedTask];
						}

						const insertIndex =
							closestEdge === "bottom" ? targetIndex + 1 : targetIndex;

						const next = [...filtered];
						next.splice(insertIndex, 0, updatedTask);
						return next;
					});

					const targetPosition = targetTask.position || 1000;
					const newPosition =
						closestEdge === "bottom"
							? targetPosition + 10
							: targetPosition - 10;

					if (draggedTask.status !== targetColumnId) {
						updateTask({
							identifier: draggedTask.identifier,
							data: { status: targetColumnId },
						});
					}

					reorderTask({
						taskId: draggedTask.id,
						data: { position: newPosition },
					});
					return;
				}

				// Case 2: Dropped onto an empty column or column area
				if (destinationData.type === "column") {
					const targetColumnId = destinationData.columnId as TaskStatus;

					queryClient.setQueryData<Task[]>(listQueryKey, (prev = []) => {
						const filtered = prev.filter((t) => t.id !== draggedTask.id);
						const updatedTask: Task = {
							...draggedTask,
							status: targetColumnId,
							updated_at: new Date().toISOString(),
						};
						return [...filtered, updatedTask];
					});

					if (draggedTask.status !== targetColumnId) {
						updateTask({
							identifier: draggedTask.identifier,
							data: { status: targetColumnId },
						});
					}
				}
			},
		});
	}, [queryClient, project.workspace_id, project.id, updateTask, reorderTask]);

	const handleAddTicket = useCallback(
		(title: string, status: TaskStatus) => {
			createTask({
				title,
				type: "task",
				status,
				priority: "Medium",
				description: "",
			});
		},
		[createTask],
	);

	const handleUpdateTicket = useCallback(
		(updatedTask: Task) => {
			updateTask({
				identifier: updatedTask.identifier,
				data: {
					title: updatedTask.title,
					description: updatedTask.description,
					priority: updatedTask.priority,
					status: updatedTask.status,
				},
			});
		},
		[updateTask],
	);

	const { tasksByColumn, filteredCount } = useMemo(() => {
		const grouped: Record<TaskStatus, Task[]> = {
			backlog: [],
			progress: [],
			paused: [],
			review: [],
			done: [],
		};
		const normalizedSearch = searchQuery.trim().toLowerCase();
		let count = 0;

		for (const t of tasks) {
			if (typeFilter !== "all" && t.type !== typeFilter) {
				continue;
			}
			if (normalizedSearch) {
				const matchesTitle = t.title.toLowerCase().includes(normalizedSearch);
				const matchesId = t.identifier.toLowerCase().includes(normalizedSearch);
				const matchesCategory =
					t.category?.toLowerCase().includes(normalizedSearch) ?? false;
				if (!matchesTitle && !matchesId && !matchesCategory) {
					continue;
				}
			}
			grouped[t.status]?.push(t);
			count += 1;
		}

		return { tasksByColumn: grouped, filteredCount: count };
	}, [tasks, searchQuery, typeFilter]);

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
			{/* Top Bar: Search board + Filter buttons */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
				<div className="flex items-center gap-2.5 flex-wrap">
					{/* Search input */}
					<input
						type="text"
						aria-label="Search board"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
						placeholder="Search board…"
						className="h-8 px-3 rounded-md bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] focus:bg-[var(--color-bg-elevated)] focus:border-[var(--color-border-focus)] text-base sm:text-xs text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] outline-none transition-colors w-full sm:w-56"
					/>

					{/* Quick Type Filter pills */}
					<fieldset className="flex items-center gap-1 bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] p-0.5 rounded-md m-0">
						<legend className="sr-only">Filter by task type</legend>
						{TASK_TYPE_FILTERS.map((type) => (
							<button
								key={type}
								type="button"
								aria-pressed={typeFilter === type}
								onClick={() => setTypeFilter(type)}
								className={`h-7 px-2.5 rounded-[5px] text-xs font-medium capitalize transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)] ${
									typeFilter === type
										? "bg-[var(--color-bg-active)] text-[var(--color-text-heading)]"
										: "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover-tint)]"
								}`}
							>
								{type === "all" ? "All types" : type}
							</button>
						))}
					</fieldset>
				</div>

				<div className="flex items-center gap-2 self-start sm:self-auto text-xs font-mono tabular-nums text-[var(--color-text-muted)]">
					{isFetching && !isLoading ? (
						<span
							aria-hidden="true"
							className="w-1.5 h-1.5 rounded-full bg-[var(--color-text-muted)] motion-safe:animate-pulse"
						/>
					) : null}
					<span className="px-2.5 py-1 rounded-md bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)]">
						{filteredCount} {filteredCount === 1 ? "task" : "tasks"}
					</span>
				</div>
			</div>

			{/* Kanban Columns */}
			<div className="w-full overflow-x-auto pb-4 flex items-start gap-3.5">
				{COLUMNS.map((col) => (
					<KanbanColumn
						key={col.id}
						id={col.id}
						title={col.title}
						tickets={tasksByColumn[col.id]}
						onAddTicket={handleAddTicket}
						onUpdateTicket={handleUpdateTicket}
					/>
				))}
			</div>
		</div>
	);
}
