import { createFileRoute } from "@tanstack/react-router";
import { type FormEvent, useMemo, useState } from "react";
import { ReferenceCard } from "#/components/common/reference-card";
import { WorkspaceUnavailable } from "#/components/shared/workspace-unavailable";
import { trackingApiAvailable } from "#/lib/api/client";
import {
	usePauseTrackMutation,
	useResumeTrackMutation,
	useStartTrackMutation,
	useStopTrackMutation,
	useTracksQuery,
} from "#/lib/api/tracks";
import { useWorkspaceQuery } from "#/lib/api/workspaces";
import type { Track } from "#/lib/types";

export const Route = createFileRoute("/_authenticated/ws/$workspaceId/track/")({
	component: trackingApiAvailable
		? WorkspaceTrackingPage
		: () => <WorkspaceUnavailable title="Tracking" />,
});

const TRACKS_SKELETON = (
	<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
		{[1, 2, 3].map((n) => (
			<div
				key={n}
				className="h-28 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] motion-safe:animate-pulse p-4 flex flex-col justify-between"
			>
				<div className="h-3 w-20 bg-white/5 rounded" />
				<div className="h-4 w-3/4 bg-white/5 rounded" />
				<div className="h-3 w-16 bg-white/5 rounded" />
			</div>
		))}
	</div>
);

function WorkspaceTrackingPage() {
	const { workspaceId } = Route.useParams();

	const { data: workspace, isLoading: isWorkspaceLoading } =
		useWorkspaceQuery(workspaceId);

	const {
		data: tracks = [],
		isLoading: isTracksLoading,
		isError,
		error,
		refetch,
		isFetching,
	} = useTracksQuery(workspaceId);

	const startTrackMutation = useStartTrackMutation(workspaceId);
	const stopTrackMutation = useStopTrackMutation(workspaceId);
	const pauseTrackMutation = usePauseTrackMutation(workspaceId);
	const resumeTrackMutation = useResumeTrackMutation(workspaceId);

	const [newDescription, setNewDescription] = useState("");
	const [isBillable, setIsBillable] = useState(true);

	const { activeTrack, pausedTrack } = useMemo(() => {
		let running: Track | undefined;
		let paused: Track | undefined;
		for (const track of tracks) {
			if (!running && track.timer_state === "running") {
				running = track;
			} else if (!paused && track.timer_state === "paused") {
				paused = track;
			}
			if (running && paused) break;
		}
		return { activeTrack: running, pausedTrack: paused };
	}, [tracks]);

	const handleStartSession = (e: FormEvent) => {
		e.preventDefault();
		const trimmedDesc = newDescription.trim();
		startTrackMutation.mutate({
			started_at: new Date().toISOString(),
			description: trimmedDesc || "Live focus block",
			billable: isBillable,
			hourly_rate: workspace?.default_hourly_rate ?? 85,
		});
		setNewDescription("");
	};

	const handleStopSession = (id: string) => {
		stopTrackMutation.mutate(id);
	};

	const handlePauseSession = (id: string) => {
		pauseTrackMutation.mutate(id);
	};

	const handleResumeSession = (id: string) => {
		resumeTrackMutation.mutate(id);
	};

	return (
		<div className="h-full w-full overflow-y-auto px-4 sm:px-6 pt-6 pb-12 max-w-5xl mx-auto flex flex-col gap-6">
			{/* Header */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-border-subtle)]">
				<div className="min-w-0">
					<div className="flex items-center gap-2">
						<h1 className="text-[clamp(1.375rem,2.5vw,1.75rem)] leading-[1.2] font-semibold text-[var(--color-text-heading)] tracking-[-0.02em] [text-wrap:balance]">
							Time Tracking
						</h1>
						{isFetching && !isTracksLoading ? (
							<span
								aria-hidden="true"
								className="w-1.5 h-1.5 rounded-full bg-[var(--color-text-muted)] motion-safe:animate-ping"
							/>
						) : null}
					</div>
					<p className="text-[0.8125rem] leading-[1.5] text-[var(--color-text-muted)] mt-1 [text-wrap:pretty]">
						Live tracking sessions & billable logs for{" "}
						{isWorkspaceLoading ? "workspace…" : workspace?.name || workspaceId}
						.
					</p>
				</div>

				<div className="flex items-center gap-2 shrink-0">
					<span className="text-[0.6875rem] font-mono tabular-nums px-2.5 py-1 rounded-md bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]">
						Rate: ${workspace?.default_hourly_rate ?? 0}/hr baseline
					</span>
				</div>
			</div>

			{/* Active Live Session Banner (if running or paused) */}
			{activeTrack ? (
				<div className="w-full bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
					<div className="min-w-0">
						<div className="flex items-center gap-2">
							<span
								aria-hidden="true"
								className="w-2 h-2 rounded-full bg-[var(--color-text-heading)] motion-safe:animate-pulse"
							/>
							<span className="text-xs font-semibold text-[var(--color-text-heading)] uppercase tracking-[0.05em]">
								Session In Progress
							</span>
						</div>
						<p className="text-sm leading-[1.4] font-medium text-[var(--color-text-body)] mt-1 break-words">
							{activeTrack.description || "Active tracking block"}
						</p>
						<p className="text-xs leading-[1.4] font-mono tabular-nums text-[var(--color-text-muted)] mt-0.5">
							{activeTrack.billable
								? `Billable @ $${activeTrack.hourly_rate}/hr`
								: "Non-billable"}
						</p>
					</div>

					<div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
						<button
							type="button"
							onClick={() => handlePauseSession(activeTrack.id)}
							disabled={pauseTrackMutation.isPending}
							className="h-8 px-3 rounded-md bg-[var(--color-bg-active)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] text-xs font-medium text-[var(--color-text-heading)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							Pause
						</button>
						<button
							type="button"
							onClick={() => handleStopSession(activeTrack.id)}
							disabled={stopTrackMutation.isPending}
							className="h-8 px-3.5 rounded-md bg-[var(--color-cta-bg)] hover:bg-[var(--color-cta-bg-hover)] text-xs font-medium text-[var(--color-cta-text)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							Stop & Save
						</button>
					</div>
				</div>
			) : pausedTrack ? (
				<div className="w-full bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
					<div className="min-w-0">
						<div className="flex items-center gap-2">
							<span
								aria-hidden="true"
								className="w-2 h-2 rounded-full bg-[var(--color-text-muted)]"
							/>
							<span className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-[0.05em]">
								Session Paused
							</span>
						</div>
						<p className="text-sm leading-[1.4] font-medium text-[var(--color-text-body)] mt-1 break-words">
							{pausedTrack.description || "Paused session"}
						</p>
					</div>

					<div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
						<button
							type="button"
							onClick={() => handleResumeSession(pausedTrack.id)}
							disabled={resumeTrackMutation.isPending}
							className="h-8 px-3.5 rounded-md bg-[var(--color-cta-bg)] hover:bg-[var(--color-cta-bg-hover)] text-xs font-medium text-[var(--color-cta-text)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							Resume
						</button>
						<button
							type="button"
							onClick={() => handleStopSession(pausedTrack.id)}
							disabled={stopTrackMutation.isPending}
							className="h-8 px-3.5 rounded-md bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] text-xs font-medium text-[var(--color-text-secondary)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							Stop & Save
						</button>
					</div>
				</div>
			) : (
				/* Quick Start Session Input Bar */
				<form
					onSubmit={handleStartSession}
					className="w-full bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] rounded-lg p-2 sm:p-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2"
				>
					<input
						type="text"
						aria-label="Session description"
						placeholder="What are you working on right now?"
						value={newDescription}
						onChange={(e) => setNewDescription(e.target.value)}
						className="flex-1 min-w-[160px] bg-transparent border-none outline-none text-base sm:text-sm leading-[1.4] text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-2.5 py-1 focus-visible:ring-1 focus-visible:ring-[var(--color-border-focus)] rounded-md"
					/>
					<div className="flex items-center gap-2 ms-auto shrink-0">
						<button
							type="button"
							aria-pressed={isBillable}
							onClick={() => setIsBillable((prev) => !prev)}
							className={`h-7 px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
								isBillable
									? "bg-[var(--color-bg-active)] text-[var(--color-text-heading)] border border-[var(--color-border-default)]"
									: "bg-[var(--color-bg-hover-tint)] text-[var(--color-text-muted)] border border-transparent"
							}`}
						>
							{isBillable ? "Billable" : "Non-billable"}
						</button>
						<button
							type="submit"
							disabled={startTrackMutation.isPending}
							className="h-8 px-3.5 rounded-md bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] transition-colors motion-safe:active:scale-[0.98] motion-safe:transition-[colors,transform] text-xs font-medium cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							Start Timer
						</button>
					</div>
				</form>
			)}

			{/* Error State */}
			{isError ? (
				<div className="p-4 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-[var(--color-text-body)] flex items-center justify-between gap-3">
					<span className="text-xs leading-[1.5] text-[var(--color-text-muted)]">
						Failed to load time tracking sessions:{" "}
						{error?.message || "Unknown error"}
					</span>
					<button
						type="button"
						onClick={() => refetch()}
						className="h-7 px-2.5 rounded-md bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] text-[var(--color-text-heading)] text-xs cursor-pointer transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						Retry
					</button>
				</div>
			) : null}

			{/* Recent Time Logs Section */}
			<div className="flex flex-col gap-3">
				<div className="flex items-center justify-between px-0.5">
					<h2 className="text-xs leading-[1.25] font-medium uppercase tracking-[0.05em] text-[var(--color-text-muted)]">
						Recent time sessions
					</h2>
					<span className="text-[0.6875rem] text-[var(--color-text-muted)] font-mono tabular-nums">
						{tracks.length} logged
					</span>
				</div>

				{/* Loading State Skeleton */}
				{isTracksLoading ? (
					TRACKS_SKELETON
				) : tracks.length === 0 ? (
					/* Empty State */
					<div className="p-8 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-center flex flex-col items-center justify-center gap-1.5">
						<p className="text-[0.8125rem] font-medium text-[var(--color-text-body)]">
							No time sessions logged
						</p>
						<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] max-w-sm [text-wrap:pretty]">
							Start tracking time on tickets or projects in this workspace to
							see your billable history here.
						</p>
					</div>
				) : (
					/* Populated Cards */
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
						{tracks.map((trk) => (
							<ReferenceCard
								key={trk.id}
								category={
									trk.billable
										? `Billable @ $${trk.hourly_rate}/hr`
										: "Non-billable"
								}
								title={trk.description || "Unlabeled tracking block"}
								badgeText={
									trk.timer_state === "running"
										? "Active Now"
										: trk.timer_state === "paused"
											? "Paused"
											: "Logged"
								}
							/>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
