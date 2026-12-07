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
	<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
		{[1, 2, 3].map((n) => (
			<div
				key={n}
				className="h-28 rounded-2xl bg-[#202022] motion-safe:animate-pulse p-4 flex flex-col justify-between"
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
		<div className="h-full w-full overflow-y-auto px-4 sm:px-8 pt-8 pb-12 max-w-5xl mx-auto flex flex-col gap-8 select-none">
			{/* Header */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
				<div>
					<div className="flex items-center gap-2">
						<h1 className="text-2xl sm:text-3xl font-semibold text-[#f4f4f5] tracking-tight">
							Time Tracking
						</h1>
						{isFetching && !isTracksLoading ? (
							<span className="w-1.5 h-1.5 rounded-full bg-[#909092] motion-safe:animate-ping" />
						) : null}
					</div>
					<p className="text-xs text-[#909092] mt-0.5">
						Live tracking sessions & billable logs for{" "}
						{isWorkspaceLoading
							? "workspace..."
							: workspace?.name || workspaceId}
						.
					</p>
				</div>

				<div className="flex items-center gap-2">
					<span className="text-xs font-mono px-3 py-1.5 rounded-full bg-[#222224] text-[#d4d4d8]">
						Rate: ${workspace?.default_hourly_rate ?? 0}/hr baseline
					</span>
				</div>
			</div>

			{/* Active Live Session Banner (if running or paused) */}
			{activeTrack ? (
				<div className="w-full bg-[#202022] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
					<div>
						<div className="flex items-center gap-2">
							<span className="w-2 h-2 rounded-full bg-white motion-safe:animate-pulse" />
							<span className="text-xs font-semibold text-[#fefefe] uppercase tracking-wider">
								Session In Progress
							</span>
						</div>
						<p className="text-base font-medium text-[#ededef] mt-0.5">
							{activeTrack.description || "Active tracking block"}
						</p>
						<p className="text-xs text-[#909092]">
							{activeTrack.billable
								? `Billable @ $${activeTrack.hourly_rate}/hr`
								: "Non-billable"}
						</p>
					</div>

					<div className="flex items-center gap-2 self-end sm:self-auto">
						<button
							type="button"
							onClick={() => handlePauseSession(activeTrack.id)}
							disabled={pauseTrackMutation.isPending}
							className="px-3 py-1.5 rounded-xl bg-[#28282a] hover:bg-[#323236] text-xs font-medium text-[#fefefe] transition-colors cursor-pointer"
						>
							Pause
						</button>
						<button
							type="button"
							onClick={() => handleStopSession(activeTrack.id)}
							disabled={stopTrackMutation.isPending}
							className="px-4 py-1.5 rounded-xl bg-white hover:bg-zinc-200 text-xs font-medium text-black transition-colors cursor-pointer shadow-md"
						>
							Stop & Save
						</button>
					</div>
				</div>
			) : pausedTrack ? (
				<div className="w-full bg-[#202022] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
					<div>
						<div className="flex items-center gap-2">
							<span className="w-2 h-2 rounded-full bg-[#909092]" />
							<span className="text-xs font-semibold text-[#909092] uppercase tracking-wider">
								Session Paused
							</span>
						</div>
						<p className="text-base font-medium text-[#ededef] mt-0.5">
							{pausedTrack.description || "Paused session"}
						</p>
					</div>

					<div className="flex items-center gap-2 self-end sm:self-auto">
						<button
							type="button"
							onClick={() => handleResumeSession(pausedTrack.id)}
							disabled={resumeTrackMutation.isPending}
							className="px-4 py-1.5 rounded-xl bg-white hover:bg-zinc-200 text-xs font-medium text-black transition-colors cursor-pointer"
						>
							Resume
						</button>
						<button
							type="button"
							onClick={() => handleStopSession(pausedTrack.id)}
							disabled={stopTrackMutation.isPending}
							className="px-4 py-1.5 rounded-xl bg-[#262628] hover:bg-[#2f2f32] text-xs font-medium text-[#d4d4d8] transition-colors cursor-pointer"
						>
							Stop & Save
						</button>
					</div>
				</div>
			) : (
				/* Quick Start Session Input Bar */
				<form
					onSubmit={handleStartSession}
					className="w-full bg-[#202022] rounded-2xl p-2.5 sm:p-3 flex items-center gap-2 shadow-xl"
				>
					<input
						type="text"
						aria-label="Session description"
						placeholder="What are you working on right now?"
						value={newDescription}
						onChange={(e) => setNewDescription(e.target.value)}
						className="flex-1 bg-transparent border-none outline-none text-xs sm:text-sm text-[#ededef] placeholder-[#71717a] px-2.5 py-1"
					/>
					<button
						type="button"
						aria-pressed={isBillable}
						onClick={() => setIsBillable((prev) => !prev)}
						className={`px-2.5 py-1 rounded-[6px] text-xs font-medium transition-colors cursor-pointer ${
							isBillable
								? "bg-[#28282a] text-[#fefefe]"
								: "bg-white/[0.04] text-[#909092]"
						}`}
					>
						{isBillable ? "Billable" : "Non-billable"}
					</button>
					<button
						type="submit"
						disabled={startTrackMutation.isPending}
						className="px-4 py-2 rounded-xl bg-white text-black hover:bg-zinc-200 transition-colors motion-safe:active:scale-[0.98] motion-safe:transition-[colors,transform] text-xs font-medium cursor-pointer shadow-md shrink-0"
					>
						Start Timer
					</button>
				</form>
			)}

			{/* Error State */}
			{isError ? (
				<div className="p-4 rounded-xl bg-[#202022] text-[#ededef] flex items-center justify-between">
					<span className="text-xs text-[#909092]">
						Failed to load time tracking sessions:{" "}
						{error?.message || "Unknown error"}
					</span>
					<button
						type="button"
						onClick={() => refetch()}
						className="px-3 py-1 rounded-lg bg-[#262628] hover:bg-[#2f2f32] text-white text-xs cursor-pointer transition-colors"
					>
						Retry
					</button>
				</div>
			) : null}

			{/* Recent Time Logs Section (seamless) */}
			<div className="flex flex-col gap-3">
				<div className="flex items-center justify-between px-0.5">
					<h2 className="text-xs font-medium uppercase tracking-wider text-[#909092]">
						Recent time sessions
					</h2>
					<span className="text-[11px] text-[#909092] font-mono">
						{tracks.length} logged
					</span>
				</div>

				{/* Loading State Skeleton */}
				{isTracksLoading ? (
					TRACKS_SKELETON
				) : tracks.length === 0 ? (
					/* Empty State */
					<div className="p-8 rounded-2xl bg-[#202022] text-center flex flex-col items-center justify-center gap-2">
						<p className="text-sm font-medium text-[#ededef]">
							No time sessions logged
						</p>
						<p className="text-xs text-[#909092] max-w-sm">
							Start tracking time on tickets or projects in this workspace to
							see your billable history here.
						</p>
					</div>
				) : (
					/* Populated Cards */
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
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
