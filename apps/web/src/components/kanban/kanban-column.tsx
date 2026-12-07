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
	onAddTicket: (title: string, status: TicketStatus) => void;
	onUpdateTicket?: (ticket: Ticket) => void;
}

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
			className={`w-[290px] shrink-0 bg-[#141415] rounded-2xl p-2.5 flex flex-col gap-2 h-fit transition-colors duration-150 select-none ${
				isOver ? "bg-[#1f1f21]" : "bg-[#141415]"
			}`}
		>
			{/* Column Header: Title + Count + Add */}
			<div className="flex items-center justify-between px-1.5 py-1 text-[#909092]">
				<div className="flex items-center gap-2">
					<h3 className="text-xs font-semibold text-[#ededef] tracking-wide">
						{title}
					</h3>
					<span className="text-[11px] font-mono font-medium text-[#909092] px-1.5 py-0.2 rounded-full bg-white/[0.04]">
						{tickets.length}
					</span>
				</div>

				<button
					type="button"
					onClick={() => setIsAdding(true)}
					title={`Add task to ${title}`}
					aria-label={`Add task to ${title}`}
					className="w-6 h-6 rounded-[6px] text-white hover:bg-[#28282a] flex items-center justify-center transition-colors cursor-pointer"
				>
					<Plus className="w-3.5 h-3.5" />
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
						className="w-full bg-[#202022] rounded-xl p-2.5 flex flex-col gap-2 shadow-lg"
					>
						<input
							ref={inputRef}
							type="text"
							aria-label={`New task title for ${title}`}
							value={newTitle}
							onChange={(e) => setNewTitle(e.target.value)}
							onKeyDown={handleKeyDown}
							placeholder="What needs to be done?"
							className="w-full bg-[#141415] text-xs text-[#ededef] placeholder-[#71717a] px-2.5 py-1.5 rounded-lg border-none outline-none focus:ring-1 focus:ring-white/20"
						/>
						<div className="flex items-center justify-between pt-1">
							<button
								type="submit"
								disabled={!newTitle.trim()}
								className="h-7 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-black transition-colors cursor-pointer"
							>
								Add task
							</button>
							<button
								type="button"
								onClick={() => {
									setIsAdding(false);
									setNewTitle("");
								}}
								className="h-7 px-2.5 text-xs text-[#909092] hover:text-[#fefefe] rounded-lg transition-colors cursor-pointer"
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
					className="w-full py-2 px-2.5 rounded-xl bg-[#202022] hover:bg-[#262628] active:bg-[#2c2c2f] text-[#909092] hover:text-[#ededef] text-xs font-medium text-center transition-colors cursor-pointer"
				>
					What needs to be done?
				</button>
			)}
		</div>
	);
});
