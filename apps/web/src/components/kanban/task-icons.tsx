import type { TaskPriority, TaskStatus } from "#/lib/types";

export const TASK_STATUSES: readonly { id: TaskStatus; label: string }[] = [
	{ id: "backlog", label: "Backlog" },
	{ id: "todo", label: "Todo" },
	{ id: "inprogress", label: "In Progress" },
	{ id: "done", label: "Done" },
	{ id: "canceled", label: "Canceled" },
];

export const TASK_PRIORITIES: readonly {
	id: TaskPriority | null;
	label: string;
}[] = [
	{ id: null, label: "No priority" },
	{ id: "low", label: "Low" },
	{ id: "medium", label: "Medium" },
	{ id: "high", label: "High" },
	{ id: "critical", label: "Critical" },
];

export const STATUS_LABELS: Record<TaskStatus, string> = {
	backlog: "Backlog",
	todo: "Todo",
	inprogress: "In Progress",
	done: "Done",
	canceled: "Canceled",
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
	low: "Low",
	medium: "Medium",
	high: "High",
	critical: "Critical",
};

export function StatusIcon({
	status,
	className = "w-3.5 h-3.5",
}: {
	status: TaskStatus;
	className?: string;
}) {
	switch (status) {
		case "backlog":
			return (
				<svg
					viewBox="0 0 16 16"
					fill="none"
					className={`${className} shrink-0 text-[var(--color-text-muted)]`}
					aria-hidden="true"
				>
					<circle
						cx="8"
						cy="8"
						r="5.5"
						stroke="currentColor"
						strokeWidth="1.4"
						strokeDasharray="2 2"
					/>
				</svg>
			);
		case "todo":
			return (
				<svg
					viewBox="0 0 16 16"
					fill="none"
					className={`${className} shrink-0 text-[var(--color-text-secondary)]`}
					aria-hidden="true"
				>
					<circle
						cx="8"
						cy="8"
						r="5.5"
						stroke="currentColor"
						strokeWidth="1.4"
					/>
				</svg>
			);
		case "inprogress":
			return (
				<svg
					viewBox="0 0 16 16"
					fill="none"
					className={`${className} shrink-0 text-[var(--color-text-heading)]`}
					aria-hidden="true"
				>
					<circle
						cx="8"
						cy="8"
						r="5.5"
						stroke="currentColor"
						strokeWidth="1.4"
					/>
					<path d="M8 2.5A5.5 5.5 0 0 0 8 13.5V2.5Z" fill="currentColor" />
				</svg>
			);
		case "done":
			return (
				<svg
					viewBox="0 0 16 16"
					fill="none"
					className={`${className} shrink-0 text-[var(--color-text-primary)]`}
					aria-hidden="true"
				>
					<circle
						cx="8"
						cy="8"
						r="5.5"
						stroke="currentColor"
						strokeWidth="1.4"
					/>
					<path
						d="M5.5 8.1 7.2 9.8 10.6 6.4"
						stroke="currentColor"
						strokeWidth="1.4"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</svg>
			);
		case "canceled":
			return (
				<svg
					viewBox="0 0 16 16"
					fill="none"
					className={`${className} shrink-0 text-[var(--color-text-muted)]`}
					aria-hidden="true"
				>
					<circle
						cx="8"
						cy="8"
						r="5.5"
						stroke="currentColor"
						strokeWidth="1.4"
					/>
					<path
						d="M6 6 10 10M10 6 6 10"
						stroke="currentColor"
						strokeWidth="1.35"
						strokeLinecap="round"
					/>
				</svg>
			);
	}
}

export function PriorityIcon({
	priority,
	className = "w-3.5 h-3.5",
}: {
	priority: TaskPriority | null;
	className?: string;
}) {
	if (!priority) {
		return (
			<svg
				viewBox="0 0 16 16"
				fill="none"
				className={`${className} shrink-0 text-[var(--color-text-muted)]`}
				aria-hidden="true"
			>
				<path
					d="M3 8h2M7 8h2M11 8h2"
					stroke="currentColor"
					strokeWidth="1.5"
					strokeLinecap="round"
				/>
			</svg>
		);
	}

	if (priority === "critical") {
		return (
			<svg
				viewBox="0 0 16 16"
				fill="none"
				className={`${className} shrink-0 text-[var(--color-text-heading)]`}
				aria-hidden="true"
			>
				<rect
					x="2"
					y="2"
					width="12"
					height="12"
					rx="3"
					stroke="currentColor"
					strokeWidth="1.35"
				/>
				<path
					d="M8 4.8v4"
					stroke="currentColor"
					strokeWidth="1.6"
					strokeLinecap="round"
				/>
				<circle cx="8" cy="11" r="0.9" fill="currentColor" />
			</svg>
		);
	}

	const activeBars = priority === "high" ? 3 : priority === "medium" ? 2 : 1;

	return (
		<svg
			viewBox="0 0 16 16"
			fill="none"
			className={`${className} shrink-0 text-[var(--color-text-secondary)]`}
			aria-hidden="true"
		>
			<rect
				x="2.5"
				y="9.5"
				width="2.2"
				height="3.5"
				rx="0.7"
				fill="currentColor"
			/>
			<rect
				x="6.9"
				y="6.5"
				width="2.2"
				height="6.5"
				rx="0.7"
				fill="currentColor"
				opacity={activeBars >= 2 ? 1 : 0.28}
			/>
			<rect
				x="11.3"
				y="3.5"
				width="2.2"
				height="9.5"
				rx="0.7"
				fill="currentColor"
				opacity={activeBars >= 3 ? 1 : 0.28}
			/>
		</svg>
	);
}
