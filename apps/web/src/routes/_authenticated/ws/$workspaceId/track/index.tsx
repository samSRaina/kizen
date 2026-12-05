import { createFileRoute } from "@tanstack/react-router";
import {
	Activity,
	AlertCircle,
	Clock,
	DollarSign,
	Pause,
	Play,
	RefreshCw,
	Square,
} from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { ReferenceCard } from "#/components/common/reference-card";
import { WorkspaceUnavailable } from "#/components/shared/workspace-unavailable";
import { workspaceApiAvailable } from "#/lib/api/client";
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
	component: workspaceApiAvailable
		? WorkspaceTrackingPage
		: () => <WorkspaceUnavailable title="Tracking" />,
});

const TRACKS_SKELETON = (
	<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
		{[1, 2, 3].map((n) => (
			<div
				key={n}
				className="h-28 rounded-2xl bg-[#111114] motion-safe:animate-pulse p-4 flex flex-col justify-between"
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
				<div className="flex items-center gap-4">
					<div className="w-11 h-11 rounded-2xl bg-emerald-950/40 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-950/20 shrink-0">
						<Activity className="w-5 h-5" />
					</div>
					<div>
						<div className="flex items-center gap-2">
							<h1 className="text-2xl sm:text-3xl font-semibold text-[#f4f4f5] tracking-tight">
								Time Tracking
							</h1>
							{isFetching && !isTracksLoading ? (
								<span className="w-1.5 h-1.5 rounded-full bg-emerald-400 motion-safe:animate-ping" />
							) : null}
						</div>
						<p className="text-xs text-[#8e8e96] mt-0.5">
							Live tracking sessions & billable logs for{" "}
							{isWorkspaceLoading
								? "workspace..."
								: workspace?.name || workspaceId}
							.
						</p>
					</div>
				</div>

				<div className="flex items-center gap-2">
					<span className="text-xs font-mono px-3 py-1.5 rounded-full bg-[#16161b] text-emerald-400">
						Rate: ${workspace?.default_hourly_rate ?? 0}/hr baseline
					</span>
				</div>
			</div>

			{/* Active Live Session Banner (if running or paused) */}
			{activeTrack ? (
				<div className="w-full bg-[#111114] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
					<div className="flex items-center gap-3.5">
						<div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 shrink-0">
							<Clock className="w-5 h-5 motion-safe:animate-pulse" />
						</div>
						<div>
							<div className="flex items-center gap-2">
								<span className="w-2 h-2 rounded-full bg-emerald-400 motion-safe:animate-pulse" />
								<span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
									Session In Progress
								</span>
							</div>
							<p className="text-base font-medium text-[#ededef] mt-0.5">
								{activeTrack.description || "Active tracking block"}
							</p>
							<p className="text-xs text-[#8e8e96]">
								{activeTrack.billable
									? `Billable @ $${activeTrack.hourly_rate}/hr`
									: "Non-billable"}
							</p>
						</div>
					</div>

					<div className="flex items-center gap-2 self-end sm:self-auto">
						<button
							type="button"
							onClick={() => handlePauseSession(activeTrack.id)}
							disabled={pauseTrackMutation.isPending}
							className="px-3 py-1.5 rounded-xl bg-[#1c1c24] hover:bg-[#252530] text-xs font-medium text-[#d4d4d8] flex items-center gap-1.5 transition-colors cursor-pointer"
						>
							<Pause className="w-3.5 h-3.5" />
							<span>Pause</span>
						</button>
						<button
							type="button"
							onClick={() => handleStopSession(activeTrack.id)}
							disabled={stopTrackMutation.isPending}
							className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-medium text-white flex items-center gap-1.5 transition-colors cursor-pointer shadow-md"
						>
							<Square className="w-3.5 h-3.5" />
							<span>Stop & Save</span>
						</button>
					</div>
				</div>
			) : pausedTrack ? (
				<div className="w-full bg-[#111114] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
					<div className="flex items-center gap-3.5">
						<div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400 shrink-0">
							<Pause className="w-5 h-5" />
						</div>
						<div>
							<div className="flex items-center gap-2">
								<span className="w-2 h-2 rounded-full bg-amber-400" />
								<span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">
									Session Paused
								</span>
							</div>
							<p className="text-base font-medium text-[#ededef] mt-0.5">
								{pausedTrack.description || "Paused session"}
							</p>
						</div>
					</div>

					<div className="flex items-center gap-2 self-end sm:self-auto">
						<button
							type="button"
							onClick={() => handleResumeSession(pausedTrack.id)}
							disabled={resumeTrackMutation.isPending}
							className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white flex items-center gap-1.5 transition-colors cursor-pointer"
						>
							<Play className="w-3.5 h-3.5" />
							<span>Resume</span>
						</button>
						<button
							type="button"
							onClick={() => handleStopSession(pausedTrack.id)}
							disabled={stopTrackMutation.isPending}
							className="px-4 py-1.5 rounded-xl bg-[#1c1c24] hover:bg-[#252530] text-xs font-medium text-[#d4d4d8] flex items-center gap-1.5 transition-colors cursor-pointer"
						>
							<Square className="w-3.5 h-3.5" />
							<span>Stop & Save</span>
						</button>
					</div>
				</div>
			) : (
				/* Quick Start Session Input Bar */
				<form
					onSubmit={handleStartSession}
					className="w-full bg-[#111114] rounded-2xl p-2.5 sm:p-3 flex items-center gap-2 shadow-xl"
				>
					<div className="w-9 h-9 rounded-xl bg-white/[0.04] flex items-center justify-center text-[#8e8e96] shrink-0">
						<Clock className="w-4 h-4" />
					</div>
					<input
						type="text"
						aria-label="Session description"
						placeholder="What are you working on right now?"
						value={newDescription}
						onChange={(e) => setNewDescription(e.target.value)}
						className="flex-1 bg-transparent border-none outline-none text-xs sm:text-sm text-[#ededef] placeholder-[#71717a] px-2 py-1"
					/>
					<button
						type="button"
						aria-pressed={isBillable}
						onClick={() => setIsBillable((prev) => !prev)}
						className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
							isBillable
								? "bg-emerald-500/10 text-emerald-400"
								: "bg-white/[0.04] text-[#71717a]"
						}`}
					>
						{isBillable ? "Billable" : "Non-billable"}
					</button>
					<button
						type="submit"
						disabled={startTrackMutation.isPending}
						className="px-4 py-2 rounded-xl bg-white text-black hover:bg-zinc-200 transition-colors motion-safe:active:scale-[0.98] motion-safe:transition-[colors,transform] text-xs font-medium cursor-pointer flex items-center gap-1.5 shadow-md shrink-0"
					>
						<Play className="w-3.5 h-3.5 fill-black" />
						<span>Start Timer</span>
					</button>
				</form>
			)}

			{/* Error State */}
			{isError ? (
				<div className="p-4 rounded-xl bg-red-950/20 text-red-400 flex items-center justify-between">
					<div className="flex items-center gap-2.5 text-xs">
						<AlertCircle className="w-4 h-4 shrink-0" />
						<span>
							Failed to load time tracking sessions:{" "}
							{error?.message || "Unknown error"}
						</span>
					</div>
					<button
						type="button"
						onClick={() => refetch()}
						className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white text-xs cursor-pointer transition-colors"
					>
						<RefreshCw className="w-3 h-3" />
						Retry
					</button>
				</div>
			) : null}

			{/* Recent Time Logs Section (seamless) */}
			<div className="flex flex-col gap-3">
				<div className="flex items-center justify-between px-0.5">
					<h2 className="text-xs font-medium uppercase tracking-wider text-[#8e8e96]">
						Recent time sessions
					</h2>
					<span className="text-[11px] text-[#71717a] font-mono">
						{tracks.length} logged
					</span>
				</div>

				{/* Loading State Skeleton */}
				{isTracksLoading ? (
					TRACKS_SKELETON
				) : tracks.length === 0 ? (
					/* Empty State */
					<div className="p-8 rounded-2xl bg-[#111114] text-center flex flex-col items-center justify-center gap-2">
						<Clock className="w-8 h-8 text-[#3f3f46] mb-1" />
						<p className="text-sm font-medium text-[#ededef]">
							No time sessions logged
						</p>
						<p className="text-xs text-[#71717a] max-w-sm">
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
								badgeVariant={
									trk.timer_state === "running"
										? "emerald"
										: trk.timer_state === "paused"
											? "amber"
											: "default"
								}
								badgeIcon={
									trk.timer_state === "running" ? (
										<span className="w-1.5 h-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse" />
									) : (
										<DollarSign className="w-3 h-3 text-[#71717a]" />
									)
								}
							/>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
