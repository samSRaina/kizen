import {
	draggable,
	dropTargetForElements,
} from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import {
	attachClosestEdge,
	type Edge,
	extractClosestEdge,
} from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge";
import {
	type FormEvent,
	type KeyboardEvent,
	memo,
	useEffect,
	useRef,
	useState,
} from "react";
import { useDismissableMenu } from "#/hooks/use-dismissable-menu";
import type { Ticket, TicketPriority } from "#/lib/types";

interface KanbanCardProps {
	ticket: Ticket;
	columnId: string;
	onUpdateTicket?: (ticket: Ticket) => void;
}

const PRIORITIES: {
	id: TicketPriority;
	label: string;
}[] = [
	{ id: "Highest", label: "Highest" },
	{ id: "High", label: "High" },
	{ id: "Medium", label: "Medium" },
	{ id: "Low", label: "Low" },
	{ id: "Lowest", label: "Lowest" },
];

export const KanbanCard = memo(function KanbanCard({
	ticket,
	columnId,
	onUpdateTicket,
}: KanbanCardProps) {
	const ref = useRef<HTMLDivElement>(null);
	const [isDragging, setIsDragging] = useState(false);
	const [closestEdge, setClosestEdge] = useState<Edge | null>(null);

	// Priority dropdown state
	const [isPriorityOpen, setIsPriorityOpen] = useState(false);
	const priorityRef = useRef<HTMLDivElement>(null);
	const priorityTriggerRef = useRef<HTMLButtonElement>(null);

	// Inline editing state
	const [isEditing, setIsEditing] = useState(false);
	const [editTitle, setEditTitle] = useState(ticket.title);
	const [editDescription, setEditDescription] = useState(
		ticket.description || "",
	);
	const titleInputRef = useRef<HTMLInputElement>(null);
	const descriptionInputRef = useRef<HTMLTextAreaElement>(null);

	useDismissableMenu({
		isOpen: isPriorityOpen,
		onClose: () => setIsPriorityOpen(false),
		containerRef: priorityRef,
		triggerRef: priorityTriggerRef,
	});

	useEffect(() => {
		const element = ref.current;
		if (!element || isEditing) return;

		const cleanDraggable = draggable({
			element,
			getInitialData: () => ({
				type: "ticket",
				ticket,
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
			canDrop: ({ source }) => source.data.type === "ticket",
			getData: ({ input }) =>
				attachClosestEdge(
					{
						type: "ticket",
						ticket,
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
	}, [ticket, columnId, isEditing]);

	// Focus title input when entering edit mode
	useEffect(() => {
		if (isEditing) {
			titleInputRef.current?.focus();
			titleInputRef.current?.select();
		}
	}, [isEditing]);

	const startEditing = () => {
		setEditTitle(ticket.title);
		setEditDescription(ticket.description || "");
		setIsPriorityOpen(false);
		setIsEditing(true);
	};

	const cancelEditing = () => {
		setIsEditing(false);
		setEditTitle(ticket.title);
		setEditDescription(ticket.description || "");
	};

	const handleSaveEdit = () => {
		if (editTitle.trim()) {
			const updated: Ticket = {
				...ticket,
				title: editTitle.trim(),
				description: editDescription.trim() || null,
				updated_at: new Date().toISOString(),
			};
			onUpdateTicket?.(updated);
			setIsEditing(false);
		}
	};

	const handleEditSubmit = (e: FormEvent) => {
		e.preventDefault();
		handleSaveEdit();
	};

	const handleFormKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
		if (e.key === "Escape") {
			e.stopPropagation();
			cancelEditing();
		}
	};

	const handleTitleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "Enter") {
			if (e.nativeEvent.isComposing || e.keyCode === 229) return;
			e.preventDefault();
			descriptionInputRef.current?.focus();
		}
	};

	const handleDescriptionKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
		if (e.key === "Enter" && !e.shiftKey) {
			if (e.nativeEvent.isComposing || e.keyCode === 229) return;
			e.preventDefault();
			handleSaveEdit();
		}
	};

	const handleSelectPriority = (priority: TicketPriority) => {
		const updated: Ticket = {
			...ticket,
			priority,
			updated_at: new Date().toISOString(),
		};
		onUpdateTicket?.(updated);
		setIsPriorityOpen(false);
	};

	return (
		<div className="relative group w-full">
			{/* Top drop target indicator line */}
			{closestEdge === "top" ? (
				<div className="absolute -top-1.5 left-0 right-0 h-1 bg-white/60 rounded-full z-20 pointer-events-none" />
			) : null}

			<div
				ref={ref}
				className={`relative w-full bg-[#202022] hover:bg-[#262628] rounded-xl p-3.5 transition-colors duration-150 motion-safe:transition-[background-color,opacity,transform] text-left select-none flex flex-col gap-2.5 shadow-sm ${
					isEditing
						? "cursor-default ring-1 ring-white/10"
						: "cursor-grab active:cursor-grabbing"
				} ${isDragging ? "opacity-30 motion-safe:scale-95" : "opacity-100"}`}
			>
				{/* INLINE EDITING MODE */}
				{isEditing ? (
					<form
						onSubmit={handleEditSubmit}
						onKeyDown={handleFormKeyDown}
						className="w-full flex flex-col gap-2"
					>
						<div className="flex items-center justify-between text-[#909092] pb-1">
							<span className="text-[10px] uppercase font-mono tracking-wider">
								Editing {ticket.identifier}
							</span>
							<button
								type="button"
								onClick={cancelEditing}
								className="text-[11px] hover:text-white rounded transition-colors cursor-pointer"
							>
								Cancel
							</button>
						</div>

						{/* Title input: Enter cascades to description */}
						<input
							ref={titleInputRef}
							type="text"
							aria-label="Ticket title"
							value={editTitle}
							onChange={(e) => setEditTitle(e.target.value)}
							onKeyDown={handleTitleKeyDown}
							placeholder="Ticket title (Enter to description)..."
							className="w-full bg-[#141415] text-[13px] font-medium text-[#ededef] px-2.5 py-1.5 rounded-lg border-none outline-none focus:ring-1 focus:ring-white/20"
						/>

						{/* Description input: Enter saves */}
						<textarea
							ref={descriptionInputRef}
							rows={2}
							aria-label="Ticket description"
							value={editDescription}
							onChange={(e) => setEditDescription(e.target.value)}
							onKeyDown={handleDescriptionKeyDown}
							placeholder="Add description (Enter to save)..."
							className="w-full bg-[#141415] text-xs text-[#909092] px-2.5 py-1.5 rounded-lg border-none outline-none resize-none focus:ring-1 focus:ring-white/20"
						/>

						<div className="flex items-center justify-end pt-1">
							<button
								type="submit"
								disabled={!editTitle.trim()}
								className="h-6 px-3 rounded-md bg-white hover:bg-zinc-200 disabled:opacity-40 text-xs font-medium text-black transition-colors cursor-pointer"
							>
								Save
							</button>
						</div>
					</form>
				) : (
					/* DEFAULT CARD DISPLAY MODE */
					<>
						{/* Top row: Clickable Title */}
						<div className="w-full flex items-start justify-between gap-2">
							<button
								type="button"
								onClick={startEditing}
								className="text-[13px] font-medium text-[#ededef] group-hover:text-white leading-snug line-clamp-2 text-left cursor-pointer hover:underline"
							>
								{ticket.title}
							</button>
						</div>

						{/* Optional Description / Category snippet */}
						{ticket.description ? (
							<p className="text-[11px] text-[#909092] line-clamp-2 leading-relaxed">
								{ticket.description}
							</p>
						) : ticket.category ? (
							<p className="text-[11px] text-[#909092] italic truncate">
								{ticket.category}
							</p>
						) : null}

						{/* Bottom row: Type + Identifier + Priority Selector */}
						<div className="w-full flex items-center justify-between pt-1">
							<div className="flex items-center gap-1.5">
								<span className="px-1.5 py-0.5 rounded bg-[#141415] text-[10px] capitalize text-[#909092]">
									{ticket.type}
								</span>
								<span className="font-mono text-[11px] font-medium text-[#909092] tracking-tight">
									{ticket.identifier}
								</span>
							</div>

							{/* Priority Toggle Dropdown */}
							<div className="relative" ref={priorityRef}>
								<button
									ref={priorityTriggerRef}
									type="button"
									title={`Priority: ${ticket.priority} (Click to change)`}
									aria-label={`Change priority (currently ${ticket.priority})`}
									aria-haspopup="listbox"
									aria-expanded={isPriorityOpen}
									onClick={(e) => {
										e.stopPropagation();
										setIsPriorityOpen((prev) => !prev);
									}}
									className="flex items-center px-1.5 py-0.5 rounded-[6px] text-[11px] text-[#909092] hover:text-[#fefefe] hover:bg-[#28282a] transition-colors cursor-pointer"
								>
									<span>{ticket.priority}</span>
								</button>

								{isPriorityOpen ? (
									<div
										role="listbox"
										aria-label="Select priority"
										className="absolute right-0 bottom-full mb-1.5 w-32 rounded-xl bg-[#222224] border border-white/[0.08] shadow-2xl p-1 z-50 text-xs flex flex-col gap-0.5"
									>
										{PRIORITIES.map((p) => {
											const isSelected = ticket.priority === p.id;
											return (
												<button
													key={p.id}
													type="button"
													role="option"
													aria-selected={isSelected}
													onClick={(e) => {
														e.stopPropagation();
														handleSelectPriority(p.id);
													}}
													className={`w-full h-7 flex items-center justify-between px-2.5 rounded-[6px] text-left transition-colors cursor-pointer ${
														isSelected
															? "bg-[#28282a] text-[#fefefe] font-medium"
															: "text-[#909092] hover:bg-white/[0.04] hover:text-[#e4e4e7]"
													}`}
												>
													<span>{p.label}</span>
												</button>
											);
										})}
									</div>
								) : null}
							</div>
						</div>
					</>
				)}
			</div>

			{/* Bottom drop target indicator line */}
			{closestEdge === "bottom" ? (
				<div className="absolute -bottom-1.5 left-0 right-0 h-1 bg-white/60 rounded-full z-20 pointer-events-none" />
			) : null}
		</div>
	);
});
