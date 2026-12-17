import { Clock, Play, Plus } from "lucide-react";
import {
	type FormEvent,
	lazy,
	Suspense,
	useEffect,
	useMemo,
	useState,
} from "react";
import { ActiveStintBar } from "#/components/kanban/active-stint-bar";
import { fetchBoardState, useBoardQuery } from "#/lib/api/board";
import { ApiError } from "#/lib/api/client";
import { useStartProjectStintMutation, useStintsQuery } from "#/lib/api/stints";
import { useTasksQuery } from "#/lib/api/tasks";
import {
	durationMsBetween,
	formatDateTimeShort,
	formatDurationMs,
	formatTimeOnly,
} from "#/lib/format";
import type { Project, Stint, Task } from "#/lib/types";

const CreateManualStintModal = lazy(
	() => import("./create-manual-stint-modal"),
);
const StintDetailModal = lazy(() => import("./stint-detail-modal"));

interface ProjectStintsPanelProps {
	workspaceId: string;
	project: Project;
	isReadOnly?: boolean;
}

type RangePreset = "today" | "7d" | "30d" | "custom";

function formatLocalDateValue(date: Date): string {
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function getPresetDates(preset: Exclude<RangePreset, "custom">): {
	fromDate: string;
	untilDate: string;
} {
	const today = new Date();
	const untilDate = formatLocalDateValue(today);
	if (preset === "today") {
		return { fromDate: untilDate, untilDate };
	}
	const daysBack = preset === "7d" ? 6 : 29;
	const start = new Date(
		today.getFullYear(),
		today.getMonth(),
		today.getDate() - daysBack,
	);
	return { fromDate: formatLocalDateValue(start), untilDate };
}

function buildWindowIso(
	fromDateStr: string,
	untilDateStr: string,
): { from: string; until: string } | null {
	if (!fromDateStr || !untilDateStr) return null;
	const [fy, fm, fd] = fromDateStr.split("-").map(Number);
	const [uy, um, ud] = untilDateStr.split("-").map(Number);
	if (!fy || !fm || !fd || !uy || !um || !ud) return null;
	const start = new Date(fy, fm - 1, fd, 0, 0, 0, 0);
	const endExclusive = new Date(uy, um - 1, ud + 1, 0, 0, 0, 0);
	if (endExclusive.getTime() <= start.getTime()) return null;
	return { from: start.toISOString(), until: endExclusive.toISOString() };
}

const STINTS_SKELETON = (
	<div className="flex flex-col motion-safe:animate-pulse border border-[var(--color-border-subtle)] rounded-lg overflow-hidden">
		{[1, 2, 3].map((n) => (
			<div
				key={n}
				className="h-14 px-4 border-b last:border-b-0 border-[var(--color-border-hairline)] flex items-center justify-between gap-3"
			>
				<div className="flex flex-col gap-1.5 flex-1">
					<div className="h-3.5 w-48 bg-white/[0.06] rounded" />
					<div className="h-3 w-32 bg-white/[0.04] rounded" />
				</div>
				<div className="h-3.5 w-16 bg-white/[0.05] rounded" />
			</div>
		))}
	</div>
);

export function ProjectStintsPanel({
	workspaceId,
	project,
	isReadOnly = false,
}: ProjectStintsPanelProps) {
	const [preset, setPreset] = useState<RangePreset>("7d");
	const initialDates = useMemo(() => getPresetDates("7d"), []);
	const [fromDate, setFromDate] = useState(initialDates.fromDate);
	const [untilDate, setUntilDate] = useState(initialDates.untilDate);
	const [includeExcluded, setIncludeExcluded] = useState(false);

	const [timerNote, setTimerNote] = useState("");
	const [actionError, setActionError] = useState<string | null>(null);
	const [isManualOpen, setIsManualOpen] = useState(false);
	const [selectedStintId, setSelectedStintId] = useState<string | null>(null);
	const [nowMs, setNowMs] = useState(() => Date.now());

	const windowIso = useMemo(
		() => buildWindowIso(fromDate, untilDate),
		[fromDate, untilDate],
	);

	const { data: board } = useBoardQuery();
	const { data: tasks = [] } = useTasksQuery(workspaceId, project.id);
	const {
		data: stints = [],
		isLoading,
		isError,
		error,
		refetch,
		isFetching,
	} = useStintsQuery(
		workspaceId,
		project.id,
		windowIso
			? {
					from: windowIso.from,
					until: windowIso.until,
					includeExcluded,
				}
			: { from: "", until: "", includeExcluded },
	);

	const startProjectStintMutation = useStartProjectStintMutation(
		workspaceId,
		project.id,
	);

	const tasksById = useMemo(() => {
		const map = new Map<string, Task>();
		for (const t of tasks) map.set(t.id, t);
		return map;
	}, [tasks]);

	const activeStintInList = useMemo(
		() =>
			board?.active_stint_id
				? (stints.find((s) => s.id === board.active_stint_id) ?? null)
				: null,
		[stints, board?.active_stint_id],
	);

	const hasRunningEntry = useMemo(
		() => stints.some((s) => s.ended_at === null),
		[stints],
	);

	useEffect(() => {
		if (!hasRunningEntry) return;
		setNowMs(Date.now());
		const ticker = window.setInterval(() => setNowMs(Date.now()), 1000);
		return () => window.clearInterval(ticker);
	}, [hasRunningEntry]);

	const effectiveTotalMs = useMemo(() => {
		let sum = 0;
		for (const s of stints) {
			if (!s.excluded) {
				sum += durationMsBetween(s.started_at, s.ended_at, nowMs);
			}
		}
		return sum;
	}, [stints, nowMs]);

	const handleSelectPreset = (nextPreset: Exclude<RangePreset, "custom">) => {
		const range = getPresetDates(nextPreset);
		setPreset(nextPreset);
		setFromDate(range.fromDate);
		setUntilDate(range.untilDate);
	};

	const handleStartProjectTimer = async (e: FormEvent) => {
		e.preventDefault();
		if (isReadOnly || startProjectStintMutation.isPending) return;
		setActionError(null);

		try {
			const currentBoard = board ?? (await fetchBoardState());
			const trimmedNote = timerNote.trim();
			await startProjectStintMutation.mutateAsync({
				expected_revision: currentBoard.revision,
				...(trimmedNote ? { description: trimmedNote } : {}),
			});
			setTimerNote("");
		} catch (err) {
			if (err instanceof ApiError && err.status === 409) {
				setActionError(
					"Board state changed concurrently or project is archived. Try again.",
				);
			} else {
				setActionError(
					err instanceof Error ? err.message : "Failed to start project timer.",
				);
			}
		}
	};

	const isRunningProjectTimerHere = Boolean(
		board?.active_stint_id &&
			board.task_id === null &&
			activeStintInList?.project_id === project.id,
	);

	return (
		<div className="w-full flex flex-col gap-4">
			{/* Global Active Stint Status Bar */}
			<ActiveStintBar tasksById={tasksById} activeStint={activeStintInList} />

			{/* Start Taskless Project Timer Bar */}
			{!isReadOnly && !isRunningProjectTimerHere ? (
				<form
					onSubmit={handleStartProjectTimer}
					className="w-full bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-2 flex flex-col sm:flex-row sm:items-center gap-2"
				>
					<input
						type="text"
						name="projectTimerNote"
						autoComplete="off"
						aria-label="Project timer note"
						placeholder="Timer note (optional)…"
						value={timerNote}
						onChange={(e) => setTimerNote(e.target.value)}
						className="w-full sm:flex-1 min-w-0 h-8 bg-transparent px-2.5 rounded-md text-base sm:text-xs text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)]"
					/>
					<button
						type="submit"
						disabled={startProjectStintMutation.isPending}
						className="w-full sm:w-auto h-8 px-3 rounded-md bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] text-xs font-medium flex items-center justify-center gap-1.5 transition-[background-color,transform] motion-safe:active:scale-[0.99] cursor-pointer disabled:opacity-50 sm:ms-auto shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						<Play
							className="w-3 h-3 fill-current shrink-0"
							aria-hidden="true"
						/>
						<span>
							{startProjectStintMutation.isPending
								? "Starting…"
								: "Start timer"}
						</span>
					</button>
				</form>
			) : null}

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

			{/* Filter & Window Toolbar */}
			<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
				<div className="flex items-center gap-2 flex-wrap">
					<fieldset
						aria-label="Date range preset"
						className="flex items-center gap-1 border-0 p-0 m-0"
					>
						<legend className="sr-only">Date range preset</legend>
						{(
							[
								{ id: "today", label: "Today" },
								{ id: "7d", label: "7 days" },
								{ id: "30d", label: "30 days" },
							] as const
						).map((opt) => (
							<button
								key={opt.id}
								type="button"
								aria-pressed={preset === opt.id}
								onClick={() => handleSelectPreset(opt.id)}
								className={`h-8 px-2.5 rounded-md border text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
									preset === opt.id
										? "bg-[var(--color-bg-active)] border-[var(--color-border-default)] text-[var(--color-text-heading)]"
										: "bg-[var(--color-bg-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
								}`}
							>
								{opt.label}
							</button>
						))}
					</fieldset>

					<div className="flex items-center gap-1.5 flex-wrap">
						<input
							type="date"
							aria-label="Window start date"
							value={fromDate}
							onChange={(e) => {
								setPreset("custom");
								setFromDate(e.target.value);
							}}
							className="h-8 px-2 rounded-md bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-base sm:text-xs font-mono tabular-nums text-[var(--color-text-body)] outline-none focus-visible:border-[var(--color-border-focus)]"
						/>
						<span
							aria-hidden="true"
							className="text-xs text-[var(--color-text-muted)]"
						>
							→
						</span>
						<input
							type="date"
							aria-label="Window end date"
							value={untilDate}
							onChange={(e) => {
								setPreset("custom");
								setUntilDate(e.target.value);
							}}
							className="h-8 px-2 rounded-md bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] text-base sm:text-xs font-mono tabular-nums text-[var(--color-text-body)] outline-none focus-visible:border-[var(--color-border-focus)]"
						/>
					</div>

					<button
						type="button"
						aria-pressed={includeExcluded}
						onClick={() => setIncludeExcluded((prev) => !prev)}
						className={`h-8 px-2.5 rounded-md border text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
							includeExcluded
								? "bg-[var(--color-bg-active)] border-[var(--color-border-default)] text-[var(--color-text-heading)]"
								: "bg-[var(--color-bg-sunken)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)]"
						}`}
					>
						Include excluded
					</button>
				</div>

				<div className="flex items-center gap-2 flex-wrap">
					{!isReadOnly ? (
						<button
							type="button"
							onClick={() => setIsManualOpen(true)}
							className="h-8 px-3 rounded-md bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-surface-hover)] hover:border-[var(--color-border-default)] text-xs font-medium text-[var(--color-text-heading)] flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							<Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
							<span>Log manual stint</span>
						</button>
					) : null}

					<div className="h-8 px-2.5 rounded-md bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] flex items-center gap-2 text-xs font-mono tabular-nums text-[var(--color-text-muted)]">
						{isFetching && !isLoading ? (
							<span
								aria-hidden="true"
								className="w-1.5 h-1.5 rounded-full bg-[var(--color-text-muted)] motion-safe:animate-pulse"
							/>
						) : null}
						<span className="text-[var(--color-text-heading)]">
							{formatDurationMs(effectiveTotalMs)}
						</span>
						<span aria-hidden="true">·</span>
						<span>
							{stints.length} {stints.length === 1 ? "entry" : "entries"}
						</span>
					</div>
				</div>
			</div>

			{/* Invalid Custom Date Range Warning */}
			{!windowIso ? (
				<div
					role="alert"
					className="px-3.5 py-2.5 rounded-lg bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-text)] text-xs"
				>
					End date must be on or after start date.
				</div>
			) : isLoading ? (
				STINTS_SKELETON
			) : isError ? (
				<div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-5 text-center flex flex-col items-center gap-2">
					<p className="text-xs leading-[1.5] text-[var(--color-text-body)]">
						Failed to load stints: {error?.message}
					</p>
					<button
						type="button"
						onClick={() => void refetch()}
						className="h-7 px-2.5 rounded-md text-xs text-[var(--color-text-heading)] bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						Retry
					</button>
				</div>
			) : stints.length === 0 ? (
				<div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-8 text-center flex flex-col items-center gap-2">
					<Clock
						className="w-5 h-5 text-[var(--color-text-muted)]"
						strokeWidth={1.6}
						aria-hidden="true"
					/>
					<p className="text-[0.8125rem] font-medium text-[var(--color-text-body)]">
						No stints in this window
					</p>
					<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] max-w-sm [text-wrap:pretty]">
						Move a task to In Progress, start a project timer above, or log a
						manual stint to record time.
					</p>
				</div>
			) : (
				<ul className="divide-y divide-[var(--color-border-hairline)] border border-[var(--color-border-subtle)] rounded-lg bg-[var(--color-bg-surface)] overflow-hidden">
					{stints.map((stint: Stint) => {
						const linkedTask = stint.task_id
							? tasksById.get(stint.task_id)
							: undefined;
						const title = linkedTask
							? linkedTask.title
							: stint.task_id
								? "Task entry"
								: "Project timer";
						const isRunning = stint.ended_at === null;
						const durationText = formatDurationMs(
							durationMsBetween(stint.started_at, stint.ended_at, nowMs),
						);

						return (
							<li
								key={stint.id}
								className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 hover:bg-[var(--color-bg-hover-tint)] transition-colors"
							>
								<div className="min-w-0 flex-1 flex flex-col gap-1">
									<div className="flex items-center gap-2 flex-wrap">
										<span
											className={`text-[0.8125rem] font-medium truncate ${
												stint.excluded
													? "text-[var(--color-text-muted)] line-through"
													: "text-[var(--color-text-heading)]"
											}`}
										>
											{title}
										</span>
										<span className="px-1.5 py-0.5 rounded bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-[0.625rem] font-medium text-[var(--color-text-secondary)]">
											{stint.source === "manual" ? "Manual" : "Auto"}
										</span>
										{stint.revision > 0 ? (
											<span className="px-1.5 py-0.5 rounded bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-[0.625rem] font-mono tabular-nums text-[var(--color-text-muted)]">
												Rev {stint.revision}
											</span>
										) : null}
										{stint.excluded ? (
											<span className="px-1.5 py-0.5 rounded bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[0.625rem] font-medium text-[var(--color-danger-text)]">
												Excluded
											</span>
										) : null}
										{isRunning ? (
											<span className="px-1.5 py-0.5 rounded bg-[var(--color-bg-active)] border border-[var(--color-border-default)] text-[0.625rem] font-medium text-[var(--color-text-heading)]">
												Running
											</span>
										) : null}
									</div>

									{stint.description ? (
										<p className="text-xs text-[var(--color-text-muted)] truncate">
											{stint.description}
										</p>
									) : null}
								</div>

								<div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
									<div className="flex flex-col sm:items-end gap-0.5">
										<span className="text-xs font-mono tabular-nums text-[var(--color-text-heading)]">
											{durationText}
										</span>
										<span className="text-[0.6875rem] font-mono tabular-nums text-[var(--color-text-muted)]">
											{formatDateTimeShort(stint.started_at)} →{" "}
											{stint.ended_at ? formatTimeOnly(stint.ended_at) : "Now"}
										</span>
									</div>

									<button
										type="button"
										onClick={() => setSelectedStintId(stint.id)}
										className="h-7 px-2.5 rounded-md bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active)] hover:border-[var(--color-border-default)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-heading)] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
									>
										{isReadOnly || isRunning ? "Inspect" : "Revise"}
									</button>
								</div>
							</li>
						);
					})}
				</ul>
			)}

			{isManualOpen ? (
				<Suspense fallback={null}>
					<CreateManualStintModal
						isOpen={isManualOpen}
						onClose={() => setIsManualOpen(false)}
						workspaceId={workspaceId}
						projectId={project.id}
						projectName={project.name}
						tasks={tasks}
					/>
				</Suspense>
			) : null}

			{selectedStintId ? (
				<Suspense fallback={null}>
					<StintDetailModal
						workspaceId={workspaceId}
						projectId={project.id}
						stintId={selectedStintId}
						tasksById={tasksById}
						isReadOnly={isReadOnly}
						onClose={() => setSelectedStintId(null)}
					/>
				</Suspense>
			) : null}
		</div>
	);
}
