import { monitorForElements } from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { extractClosestEdge } from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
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
	<div className="w-full flex items-start gap-4 overflow-x-auto pb-4 motion-safe:animate-pulse">
		{COLUMNS.map((col) => (
			<div
				key={col.id}
				className="w-[290px] h-[320px] bg-[#141415] rounded-2xl p-4 shrink-0"
			/>
		))}
	</div>
);

export function KanbanBoard({ project }: KanbanBoardProps) {
	const queryClient = useQueryClient();

	// Server state via TanStack Query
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

					// Optimistically update TanStack Query cache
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

					// Calculate new fractional position
					const targetPosition = targetTask.position || 1000;
					const newPosition =
						closestEdge === "bottom"
							? targetPosition + 10
							: targetPosition - 10;

					// Send API update if status changed
					if (draggedTask.status !== targetColumnId) {
						updateTask({
							identifier: draggedTask.identifier,
							data: { status: targetColumnId },
						});
					}

					// Send API reorder mutation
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

	// Add new task directly into a column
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

	// Inline ticket updates (title, description, priority)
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

	// Single-pass filter and column grouping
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
			<div className="w-full bg-[#202022] rounded-2xl p-6 text-center flex flex-col items-center gap-3">
				<p className="text-xs font-medium text-[#ededef]">
					Could not load project tasks: {error?.message}
				</p>
				<button
					type="button"
					onClick={() => refetch()}
					className="h-8 px-3 rounded-lg bg-[#262628] text-xs font-medium text-white cursor-pointer"
				>
					Retry
				</button>
			</div>
		);
	}

	return (
		<div className="w-full flex flex-col gap-6 select-none">
			{/* Top Bar: Search board + Filter buttons */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
				<div className="flex items-center gap-2.5 flex-wrap">
					{/* Search input */}
					<input
						type="text"
						aria-label="Search board"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
						placeholder="Search board"
						className="h-8 px-3 rounded-lg bg-[#141415] hover:bg-[#202022] focus:bg-[#222224] text-xs text-[#ededef] placeholder-[#71717a] border-none outline-none transition-colors w-44 sm:w-56"
					/>

					{/* Quick Type Filter pills */}
					<div className="flex items-center gap-1 bg-[#141415] p-0.5 rounded-lg">
						{TASK_TYPE_FILTERS.map((type) => (
							<button
								key={type}
								type="button"
								onClick={() => setTypeFilter(type)}
								className={`h-7 px-2.5 rounded-[6px] text-xs font-medium capitalize transition-colors cursor-pointer ${
									typeFilter === type
										? "bg-[#28282a] text-[#fefefe]"
										: "text-[#909092] hover:text-[#e4e4e7] hover:bg-white/[0.04]"
								}`}
							>
								{type === "all" ? "All types" : type}
							</button>
						))}
					</div>
				</div>

				<div className="flex items-center gap-2 self-start sm:self-auto text-xs font-mono text-[#909092]">
					{isFetching && !isLoading ? (
						<span className="w-1.5 h-1.5 rounded-full bg-[#909092] motion-safe:animate-pulse" />
					) : null}
					<span className="px-2.5 py-1 rounded-full bg-[#141415]">
						{filteredCount} {filteredCount === 1 ? "task" : "tasks"}
					</span>
				</div>
			</div>

			{/* Kanban Columns */}
			<div className="w-full overflow-x-auto pb-4 flex items-start gap-4">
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

				{/* Add column placeholder pill */}
				<button
					type="button"
					title="Add column"
					aria-label="Add column"
					className="w-10 h-10 rounded-2xl bg-[#141415] hover:bg-[#222224] flex items-center justify-center text-white transition-colors shrink-0 mt-1 cursor-pointer"
				>
					<Plus className="w-4 h-4" />
				</button>
			</div>
		</div>
	);
}
