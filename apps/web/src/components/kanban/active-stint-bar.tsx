import { Square } from "lucide-react";
import { useEffect } from "react";
import {
	useBoardQuery,
	useHeartbeatStintMutation,
	useStopStintMutation,
} from "#/lib/api/board";
import type { Task } from "#/lib/types";

interface ActiveStintBarProps {
	tasksById: Map<string, Task>;
}

const HEARTBEAT_INTERVAL_MS = 30_000;

export function ActiveStintBar({ tasksById }: ActiveStintBarProps) {
	const { data: board } = useBoardQuery();
	const { mutate: sendHeartbeat } = useHeartbeatStintMutation();
	const { mutate: stopStint, isPending: isStopping } = useStopStintMutation();

	const activeStintId = board?.active_stint_id;
	const activeTaskId = board?.task_id;

	useEffect(() => {
		if (!activeStintId) return;

		const pulseIfVisible = () => {
			if (document.visibilityState === "visible") {
				sendHeartbeat(activeStintId);
			}
		};

		const intervalId = window.setInterval(
			pulseIfVisible,
			HEARTBEAT_INTERVAL_MS,
		);
		document.addEventListener("visibilitychange", pulseIfVisible);

		return () => {
			window.clearInterval(intervalId);
			document.removeEventListener("visibilitychange", pulseIfVisible);
		};
	}, [activeStintId, sendHeartbeat]);

	if (!activeStintId) {
		return null;
	}

	const activeTask = activeTaskId ? tasksById.get(activeTaskId) : undefined;

	return (
		<output
			aria-live="polite"
			className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-default)] text-xs"
		>
			<div className="flex items-center gap-2 min-w-0">
				<span
					aria-hidden="true"
					className="w-2 h-2 rounded-full bg-[var(--color-text-heading)] motion-safe:animate-pulse shrink-0"
				/>
				<span className="text-[var(--color-text-muted)] shrink-0">
					Active stint
				</span>
				<span aria-hidden="true" className="text-[var(--color-text-muted)]">
					·
				</span>
				<span className="font-medium text-[var(--color-text-heading)] truncate">
					{activeTask ? activeTask.title : "Running in another project"}
				</span>
			</div>

			<button
				type="button"
				disabled={isStopping}
				onClick={() => stopStint(activeStintId)}
				className="h-7 px-2.5 rounded-md bg-[var(--color-bg-surface-hover)] hover:bg-[var(--color-bg-active-hover)] border border-[var(--color-border-subtle)] text-xs font-medium text-[var(--color-text-heading)] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
			>
				<Square className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
				<span>{isStopping ? "Stopping…" : "Stop"}</span>
			</button>
		</output>
	);
}
