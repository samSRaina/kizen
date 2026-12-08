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
import type { Ticket, TicketPriority, TicketStatus } from "#/lib/types";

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

const STATUSES: {
	id: TicketStatus;
	label: string;
}[] = [
	{ id: "backlog", label: "Backlog" },
	{ id: "progress", label: "In Progress" },
	{ id: "paused", label: "Paused" },
	{ id: "review", label: "In Review" },
	{ id: "done", label: "Done" },
];

export const KanbanCard = memo(function KanbanCard({
	ticket,
	columnId,
	onUpdateTicket,
}: KanbanCardProps) {
	const ref = useRef<HTMLDivElement>(null);
	const [isDragging, setIsDragging] = useState(false);
	const [closestEdge, setClosestEdge] = useState<Edge | null>(null);

	// Status & Priority dropdown states
	const [isStatusOpen, setIsStatusOpen] = useState(false);
	const statusRef = useRef<HTMLDivElement>(null);
	const statusTriggerRef = useRef<HTMLButtonElement>(null);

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
		isOpen: isStatusOpen,
		onClose: () => setIsStatusOpen(false),
		containerRef: statusRef,
		triggerRef: statusTriggerRef,
	});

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
		setIsStatusOpen(false);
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

	const handleSelectStatus = (status: TicketStatus) => {
		if (status !== ticket.status) {
			const updated: Ticket = {
				...ticket,
				status,
				updated_at: new Date().toISOString(),
			};
			onUpdateTicket?.(updated);
		}
		setIsStatusOpen(false);
	};

	const currentStatusLabel =
		STATUSES.find((s) => s.id === ticket.status)?.label ?? ticket.status;

	return (
		<div className="relative group w-full">
			{/* Top drop target indicator line */}
			{closestEdge === "top" ? (
				<div className="absolute -top-1.5 inset-x-0 h-0.5 bg-[var(--color-text-heading)] rounded-full z-20 pointer-events-none" />
			) : null}

			<div
				ref={ref}
				className={`relative w-full bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-surface-hover)] border rounded-lg p-3 transition-colors duration-150 motion-safe:transition-[background-color,border-color,opacity,transform] text-start flex flex-col gap-2 ${
					isEditing
						? "cursor-default border-[var(--color-border-default)]"
						: "border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] cursor-grab active:cursor-grabbing"
				} ${isDragging ? "opacity-30 motion-safe:scale-95 select-none" : "opacity-100"}`}
			>
				{/* INLINE EDITING MODE */}
				{isEditing ? (
					<form
						onSubmit={handleEditSubmit}
						onKeyDown={handleFormKeyDown}
						className="w-full flex flex-col gap-2"
					>
						<div className="flex items-center justify-between text-[var(--color-text-muted)] pb-0.5">
							<span className="text-[0.625rem] uppercase font-mono tabular-nums tracking-[0.05em]">
								Editing {ticket.identifier}
							</span>
							<button
								type="button"
								onClick={cancelEditing}
								className="text-[0.6875rem] hover:text-[var(--color-text-heading)] rounded px-1 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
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
							placeholder="Ticket title (Enter to description)…"
							className="w-full bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] text-base sm:text-[0.8125rem] font-medium text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-2.5 py-1.5 rounded-md outline-none focus:border-[var(--color-border-focus)]"
						/>

						{/* Description input: Enter saves */}
						<textarea
							ref={descriptionInputRef}
							rows={2}
							aria-label="Ticket description"
							value={editDescription}
							onChange={(e) => setEditDescription(e.target.value)}
							onKeyDown={handleDescriptionKeyDown}
							placeholder="Add description (Enter to save)…"
							className="w-full bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] text-base sm:text-xs text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-2.5 py-1.5 rounded-md outline-none resize-none focus:border-[var(--color-border-focus)]"
						/>

						<div className="flex items-center justify-end pt-0.5">
							<button
								type="submit"
								disabled={!editTitle.trim()}
								className="h-7 px-3 rounded-md bg-[var(--color-cta-bg)] hover:bg-[var(--color-cta-bg-hover)] disabled:opacity-40 text-xs font-medium text-[var(--color-cta-text)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
							>
								Save
							</button>
						</div>
					</form>
				) : (
					/* DEFAULT CARD DISPLAY MODE */
					<>
						{/* Top row: Clickable Title */}
						<div className="w-full flex items-start justify-between gap-2 min-w-0">
							<button
								type="button"
								title={ticket.title}
								onClick={startEditing}
								className="text-[0.8125rem] leading-[1.35] font-medium text-[var(--color-text-body)] group-hover:text-[var(--color-text-heading)] line-clamp-2 break-words text-start cursor-pointer hover:underline [text-underline-position:from-font] [text-decoration-thickness:from-font] rounded-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
							>
								{ticket.title}
							</button>
						</div>

						{/* Optional Description / Category snippet */}
						{ticket.description ? (
							<p
								title={ticket.description}
								className="text-xs leading-[1.45] text-[var(--color-text-muted)] line-clamp-2 break-words [text-wrap:pretty]"
							>
								{ticket.description}
							</p>
						) : ticket.category ? (
							<p
								title={ticket.category}
								className="text-xs leading-[1.4] text-[var(--color-text-muted)] truncate"
							>
								{ticket.category}
							</p>
						) : null}

						{/* Bottom row: Type + Identifier + Status/Priority Selectors */}
						<div className="w-full flex items-center justify-between gap-1.5 pt-1">
							<div className="flex items-center gap-1.5 min-w-0">
								<span className="px-1.5 py-0.5 rounded bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] text-[0.625rem] leading-[1.2] capitalize text-[var(--color-text-muted)] shrink-0">
									{ticket.type}
								</span>
								<span className="font-mono tabular-nums text-[0.6875rem] leading-[1.2] font-medium text-[var(--color-text-muted)] tracking-[-0.01em] truncate">
									{ticket.identifier}
								</span>
							</div>

							<div className="flex items-center gap-1 shrink-0">
								{/* Keyboard-accessible Status Switcher */}
								<div className="relative" ref={statusRef}>
									<button
										ref={statusTriggerRef}
										type="button"
										title={`Status: ${currentStatusLabel} (Click to move column)`}
										aria-label={`Change status (currently ${currentStatusLabel})`}
										aria-haspopup="listbox"
										aria-expanded={isStatusOpen}
										onClick={(e) => {
											e.stopPropagation();
											setIsPriorityOpen(false);
											setIsStatusOpen((prev) => !prev);
										}}
										className="flex items-center px-1.5 py-0.5 rounded-[5px] text-[0.6875rem] leading-[1.2] text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-active)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
									>
										<span>{currentStatusLabel}</span>
									</button>

									{isStatusOpen ? (
										<div
											role="listbox"
											aria-label="Move ticket to column"
											className="absolute end-0 bottom-full mb-1.5 w-32 rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] shadow-2xl p-1 z-50 text-xs flex flex-col gap-0.5"
										>
											{STATUSES.map((s) => {
												const isSelected = ticket.status === s.id;
												return (
													<button
														key={s.id}
														type="button"
														role="option"
														aria-selected={isSelected}
														onClick={(e) => {
															e.stopPropagation();
															handleSelectStatus(s.id);
														}}
														className={`w-full h-7 flex items-center justify-between px-2.5 rounded-[5px] text-start transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)] ${
															isSelected
																? "bg-[var(--color-bg-active)] text-[var(--color-text-heading)] font-medium"
																: "text-[var(--color-text-muted)] hover:bg-[var(--color-bg-hover-tint)] hover:text-[var(--color-text-primary)]"
														}`}
													>
														<span>{s.label}</span>
													</button>
												);
											})}
										</div>
									) : null}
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
											setIsStatusOpen(false);
											setIsPriorityOpen((prev) => !prev);
										}}
										className="flex items-center px-1.5 py-0.5 rounded-[5px] text-[0.6875rem] leading-[1.2] text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-active)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
									>
										<span>{ticket.priority}</span>
									</button>

									{isPriorityOpen ? (
										<div
											role="listbox"
											aria-label="Select priority"
											className="absolute end-0 bottom-full mb-1.5 w-32 rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] shadow-2xl p-1 z-50 text-xs flex flex-col gap-0.5"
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
														className={`w-full h-7 flex items-center justify-between px-2.5 rounded-[5px] text-start transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)] ${
															isSelected
																? "bg-[var(--color-bg-active)] text-[var(--color-text-heading)] font-medium"
																: "text-[var(--color-text-muted)] hover:bg-[var(--color-bg-hover-tint)] hover:text-[var(--color-text-primary)]"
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
						</div>
					</>
				)}
			</div>

			{/* Bottom drop target indicator line */}
			{closestEdge === "bottom" ? (
				<div className="absolute -bottom-1.5 inset-x-0 h-0.5 bg-[var(--color-text-heading)] rounded-full z-20 pointer-events-none" />
			) : null}
		</div>
	);
});
