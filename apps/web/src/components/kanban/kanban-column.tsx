import { dropTargetForElements } from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { Plus } from "lucide-react";
import {
	type FormEvent,
	type KeyboardEvent,
	memo,
	useEffect,
	useRef,
	useState,
} from "react";
import type { Ticket, TicketStatus } from "#/lib/types";
import { KanbanCard } from "./kanban-card";

interface KanbanColumnProps {
	id: TicketStatus;
	title: string;
	tickets: Ticket[];
	onAddTicket: (title: string, status: TaskStatusFallback) => void;
	onUpdateTicket?: (ticket: Ticket) => void;
}

type TaskStatusFallback = TicketStatus;

export const KanbanColumn = memo(function KanbanColumn({
	id,
	title,
	tickets,
	onAddTicket,
	onUpdateTicket,
}: KanbanColumnProps) {
	const columnRef = useRef<HTMLDivElement>(null);
	const [isOver, setIsOver] = useState(false);
	const [isAdding, setIsAdding] = useState(false);
	const [newTitle, setNewTitle] = useState("");
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		const element = columnRef.current;
		if (!element) return;

		return dropTargetForElements({
			element,
			canDrop: ({ source }) => source.data.type === "ticket",
			getData: () => ({
				type: "column",
				columnId: id,
			}),
			onDragEnter: () => setIsOver(true),
			onDragLeave: () => setIsOver(false),
			onDrop: () => setIsOver(false),
		});
	}, [id]);

	useEffect(() => {
		if (isAdding) {
			inputRef.current?.focus();
		}
	}, [isAdding]);

	const handleCreateTicket = () => {
		if (newTitle.trim()) {
			onAddTicket(newTitle.trim(), id);
			setNewTitle("");
			setIsAdding(false);
		}
	};

	const handleFormSubmit = (e: FormEvent) => {
		e.preventDefault();
		handleCreateTicket();
	};

	const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "Enter") {
			if (e.nativeEvent.isComposing || e.keyCode === 229) return;
			e.preventDefault();
			handleCreateTicket();
		} else if (e.key === "Escape") {
			setIsAdding(false);
			setNewTitle("");
		}
	};

	return (
		<div
			ref={columnRef}
			className={`w-[280px] shrink-0 rounded-lg border p-2.5 flex flex-col gap-2 h-fit transition-colors duration-150 ${
				isOver
					? "bg-[var(--color-bg-surface)] border-[var(--color-border-default)]"
					: "bg-[var(--color-bg-sunken)] border-[var(--color-border-subtle)]"
			}`}
		>
			{/* Column Header: Title + Count + Add */}
			<div className="flex items-center justify-between px-1 py-0.5 text-[var(--color-text-muted)]">
				<div className="flex items-center gap-2 min-w-0">
					<h2 className="text-xs leading-[1.25] font-semibold text-[var(--color-text-body)] tracking-[0.01em] truncate">
						{title}
					</h2>
					<span className="text-[0.6875rem] leading-[1.2] font-mono tabular-nums font-medium text-[var(--color-text-muted)] px-1.5 py-0.5 rounded bg-[var(--color-bg-hover-tint)]">
						{tickets.length}
					</span>
				</div>

				<button
					type="button"
					onClick={() => setIsAdding(true)}
					title={`Add task to ${title}`}
					aria-label={`Add task to ${title}`}
					className="w-6 h-6 rounded-[6px] text-[var(--color-text-heading)] hover:bg-[var(--color-bg-active)] flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
				>
					<Plus className="w-3.5 h-3.5 shrink-0" />
				</button>
			</div>

			{/* Card List (only rendered if has items) */}
			{tickets.length > 0 ? (
				<div className="flex flex-col gap-2 w-full">
					{tickets.map((ticket) => (
						<KanbanCard
							key={ticket.id}
							ticket={ticket}
							columnId={id}
							onUpdateTicket={onUpdateTicket}
						/>
					))}
				</div>
			) : null}

			{/* Inline Quick Create */}
			{isAdding ? (
				<div className="w-full">
					<form
						onSubmit={handleFormSubmit}
						className="w-full bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-lg p-2.5 flex flex-col gap-2"
					>
						<input
							ref={inputRef}
							type="text"
							aria-label={`New task title for ${title}`}
							value={newTitle}
							onChange={(e) => setNewTitle(e.target.value)}
							onKeyDown={handleKeyDown}
							placeholder="Task title…"
							className="w-full bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] text-base sm:text-xs text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-2.5 py-1.5 rounded-md outline-none focus:border-[var(--color-border-focus)]"
						/>
						<div className="flex items-center justify-between pt-0.5">
							<button
								type="submit"
								disabled={!newTitle.trim()}
								className="h-7 px-3 rounded-md bg-[var(--color-cta-bg)] hover:bg-[var(--color-cta-bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-[var(--color-cta-text)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
							>
								Add task
							</button>
							<button
								type="button"
								onClick={() => {
									setIsAdding(false);
									setNewTitle("");
								}}
								className="h-7 px-2.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
							>
								Cancel
							</button>
						</div>
					</form>
				</div>
			) : (
				<button
					type="button"
					onClick={() => setIsAdding(true)}
					className="w-full py-1.5 px-2.5 rounded-md bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-body)] text-xs font-medium text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
				>
					+ Add task
				</button>
			)}
		</div>
	);
});
