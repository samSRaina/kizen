import { Square } from "lucide-react";
import { useEffect, useState } from "react";
import {
	useBoardQuery,
	useHeartbeatStintMutation,
	useStopStintMutation,
} from "#/lib/api/board";
import { durationMsBetween, formatDurationMs } from "#/lib/format";
import type { Stint, Task } from "#/lib/types";

interface ActiveStintBarProps {
	tasksById: Map<string, Task>;
	activeStint?: Stint | null;
}

const HEARTBEAT_INTERVAL_MS = 30_000;

export function ActiveStintBar({
	tasksById,
	activeStint,
}: ActiveStintBarProps) {
	const { data: board } = useBoardQuery();
	const { mutate: sendHeartbeat } = useHeartbeatStintMutation();
	const { mutate: stopStint, isPending: isStopping } = useStopStintMutation();
	const [nowMs, setNowMs] = useState(() => Date.now());

	const activeStintId = board?.active_stint_id;
	const activeTaskId = board?.task_id ?? null;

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

	useEffect(() => {
		if (!activeStintId || !activeStint?.started_at) return;
		setNowMs(Date.now());
		const ticker = window.setInterval(() => setNowMs(Date.now()), 1000);
		return () => window.clearInterval(ticker);
	}, [activeStintId, activeStint?.started_at]);

	if (!activeStintId) {
		return null;
	}

	const activeTask = activeTaskId ? tasksById.get(activeTaskId) : undefined;
	const labelText = activeTask
		? activeTask.title
		: activeTaskId === null
			? activeStint?.description?.trim() || "Project timer"
			: "Running in another project";

	const elapsedText =
		activeStint && activeStint.id === activeStintId
			? formatDurationMs(durationMsBetween(activeStint.started_at, null, nowMs))
			: null;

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
					{labelText}
				</span>
				{elapsedText ? (
					<span className="font-mono tabular-nums text-[0.6875rem] text-[var(--color-text-secondary)] shrink-0">
						{elapsedText}
					</span>
				) : null}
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
