import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { ReferenceCard } from "#/components/common/reference-card";
import { CreateWorkspaceModal } from "#/components/modals/create-workspace-modal";
import { useWorkspacesQuery } from "#/lib/api/workspaces";

export const Route = createFileRoute("/_authenticated/ws/")({
	component: WorkspacesDirectoryPage,
});

const WORKSPACES_SKELETON = (
	<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
		{[1, 2, 3].map((n) => (
			<div
				key={n}
				className="w-full bg-[#202022] rounded-2xl p-5 min-h-[140px] flex flex-col justify-between motion-safe:animate-pulse"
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
		<div className="h-full w-full overflow-y-auto px-4 sm:px-8 pt-6 pb-12 max-w-5xl mx-auto flex flex-col gap-5 select-none">
			{/* Top Controls */}
			<div className="flex items-center justify-end gap-2">
				<span className="text-xs font-mono px-3 py-1.5 rounded-full bg-[#222224] text-[#d4d4d8] flex items-center gap-1.5">
					{isFetching && !isLoading ? (
						<span className="w-1.5 h-1.5 rounded-full bg-[#909092] motion-safe:animate-pulse" />
					) : null}
					{workspaces.length} total
				</span>
				<button
					type="button"
					onClick={() => setIsCreateModalOpen(true)}
					title="Create workspace"
					aria-label="Create workspace"
					className="w-7 h-7 rounded-[6px] text-white hover:bg-[#28282a] flex items-center justify-center transition-colors cursor-pointer"
				>
					<Plus className="w-4 h-4" />
				</button>
			</div>

			{/* Loading State */}
			{isLoading ? WORKSPACES_SKELETON : null}

			{/* Error State */}
			{isError ? (
				<div className="bg-[#202022] rounded-2xl p-6 flex flex-col items-center justify-center gap-3 text-center">
					<div className="flex flex-col gap-1">
						<p className="text-xs font-medium text-[#ededef]">
							Failed to load workspace
						</p>
						<p className="text-[11px] text-[#909092]">
							{error?.message || "Could not retrieve workspace from API."}
						</p>
					</div>
					<button
						type="button"
						onClick={() => refetch()}
						className="mt-1 h-8 px-3 rounded-lg bg-[#262628] hover:bg-[#2f2f32] text-xs font-medium text-[#ededef] transition-colors cursor-pointer"
					>
						Retry
					</button>
				</div>
			) : null}

			{/* Empty State */}
			{!isLoading && !isError && workspaces.length === 0 ? (
				<div className="bg-[#202022] rounded-2xl p-8 flex flex-col items-center justify-center gap-2 text-center">
					<p className="text-xs font-medium text-[#ededef]">
						No workspace configured
					</p>
					<p className="text-xs text-[#909092] max-w-sm">
						Create a workspace to begin organizing client projects and tracking
						billable hours.
					</p>
				</div>
			) : null}

			{/* Workspace Grid */}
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

			{/* Create Workspace Modal */}
			<CreateWorkspaceModal
				isOpen={isCreateModalOpen}
				onClose={() => setIsCreateModalOpen(false)}
			/>
		</div>
	);
}
