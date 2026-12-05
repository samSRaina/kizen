import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
	AlertCircle,
	Briefcase,
	FolderGit2,
	Plus,
	RefreshCw,
} from "lucide-react";
import { useState } from "react";
import { ReferenceBanner } from "#/components/common/reference-banner";
import { ReferenceCard } from "#/components/common/reference-card";
import { CreateWorkspaceModal } from "#/components/modals/create-workspace-modal";
import { WorkspaceUnavailable } from "#/components/shared/workspace-unavailable";
import { workspaceApiAvailable } from "#/lib/api/client";
import { useWorkspacesQuery } from "#/lib/api/workspaces";

export const Route = createFileRoute("/_authenticated/ws/")({
	component: workspaceApiAvailable
		? WorkspacesDirectoryPage
		: () => <WorkspaceUnavailable title="Workspaces" />,
});

const WORKSPACES_SKELETON = (
	<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
		{[1, 2, 3].map((n) => (
			<div
				key={n}
				className="w-full bg-[#121216] rounded-2xl p-5 min-h-[140px] flex flex-col justify-between motion-safe:animate-pulse"
			>
				<div className="flex flex-col gap-2">
					<div className="h-3 w-20 bg-white/[0.04] rounded" />
					<div className="h-4 w-36 bg-white/[0.06] rounded" />
				</div>
				<div className="h-5 w-16 bg-white/[0.04] rounded-full" />
			</div>
		))}
	</div>
);

function WorkspacesDirectoryPage() {
	const navigate = useNavigate();
	const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
	const {
		data: workspaces = [],
		isLoading,
		isError,
		error,
		refetch,
		isFetching,
	} = useWorkspacesQuery();

	return (
		<div className="h-full w-full overflow-y-auto px-4 sm:px-8 pt-8 pb-12 max-w-5xl mx-auto flex flex-col gap-9 select-none">
			{/* Header */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
				<div className="flex items-center gap-4">
					<div className="w-11 h-11 rounded-2xl bg-[#1d4ed8]/20 flex items-center justify-center text-[#60a5fa] shadow-lg shadow-blue-950/20 shrink-0">
						<Briefcase className="w-5 h-5" />
					</div>
					<div>
						<h1 className="text-2xl sm:text-3xl font-semibold text-[#f4f4f5] tracking-tight">
							Workspaces
						</h1>
						<p className="text-xs text-[#8e8e96] mt-0.5">
							Select an active client account or operational workspace.
						</p>
					</div>
				</div>

				<div className="flex items-center gap-2">
					<button
						type="button"
						onClick={() => setIsCreateModalOpen(true)}
						className="px-3 py-1.5 rounded-xl bg-white text-black text-xs font-medium hover:bg-zinc-200 transition-colors cursor-pointer flex items-center gap-1.5 shadow-md"
					>
						<Plus className="w-3.5 h-3.5" />
						<span>New Workspace</span>
					</button>
					<span className="text-xs font-mono px-3 py-1.5 rounded-full bg-[#16161b] text-[#d4d4d8] flex items-center gap-1.5">
						{isFetching && !isLoading ? (
							<span className="w-1.5 h-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse" />
						) : null}
						{workspaces.length} total
					</span>
				</div>
			</div>

			{/* Workspaces Section */}
			<div className="flex flex-col gap-3">
				<div className="flex items-center justify-between px-0.5">
					<h2 className="text-xs font-medium uppercase tracking-wider text-[#8e8e96]">
						All workspaces
					</h2>
				</div>

				{/* Loading State */}
				{isLoading ? WORKSPACES_SKELETON : null}

				{/* Error State */}
				{isError ? (
					<div className="bg-rose-950/20 rounded-2xl p-6 flex flex-col items-center justify-center gap-3 text-center">
						<AlertCircle className="w-6 h-6 text-rose-400" />
						<div className="flex flex-col gap-1">
							<p className="text-xs font-medium text-rose-300">
								Failed to load workspaces
							</p>
							<p className="text-[11px] text-[#8e8e96]">
								{error?.message || "Could not retrieve workspaces from API."}
							</p>
						</div>
						<button
							type="button"
							onClick={() => refetch()}
							className="mt-1 h-8 px-3 rounded-lg bg-[#1c1c24] hover:bg-[#252530] text-xs font-medium text-[#ededef] flex items-center gap-1.5 transition-colors cursor-pointer"
						>
							<RefreshCw className="w-3.5 h-3.5" />
							<span>Retry</span>
						</button>
					</div>
				) : null}

				{/* Empty State */}
				{!isLoading && !isError && workspaces.length === 0 ? (
					<div className="bg-[#121216] rounded-2xl p-8 flex flex-col items-center justify-center gap-2 text-center">
						<Briefcase className="w-6 h-6 text-[#71717a]" />
						<p className="text-xs font-medium text-[#ededef]">
							No workspaces configured
						</p>
						<p className="text-xs text-[#71717a] max-w-sm">
							Create a workspace to begin organizing client projects and
							tracking billable hours.
						</p>
					</div>
				) : null}

				{/* Workspaces Grid */}
				{!isLoading && !isError && workspaces.length > 0 ? (
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
						{workspaces.map((ws) => (
							<ReferenceCard
								key={ws.id}
								category={ws.category || "Freelance Workspace"}
								title={ws.name}
								description={
									ws.description || "Workspace overview and client projects."
								}
								badgeText={`$${ws.default_hourly_rate}/hr baseline`}
								badgeVariant="emerald"
								badgeIcon={<FolderGit2 className="w-3 h-3 text-emerald-400" />}
								onClick={() =>
									navigate({
										to: "/ws/$workspaceId",
										params: { workspaceId: ws.id },
									})
								}
							/>
						))}
					</div>
				) : null}
			</div>

			{/* Action Banner */}
			<ReferenceBanner
				title="Create a new client workspace"
				description="Configure a custom baseline hourly rate, invite collaborators, and setup project prefixes."
				buttonText="New Workspace"
				icon={<Plus className="w-5 h-5 text-emerald-400" />}
				onButtonClick={() => setIsCreateModalOpen(true)}
			/>

			{/* Create Workspace Modal */}
			<CreateWorkspaceModal
				isOpen={isCreateModalOpen}
				onClose={() => setIsCreateModalOpen(false)}
			/>
		</div>
	);
}
