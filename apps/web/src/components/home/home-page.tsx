import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { ReferenceCard } from "#/components/common/reference-card";
import { CreateWorkspaceModal } from "#/components/modals/create-workspace-modal";
import { useWorkspacesQuery } from "#/lib/api/workspaces";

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

export function HomePage() {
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

	const handleSelectWorkspace = (workspaceId: string) => {
		navigate({
			to: "/ws/$workspaceId",
			params: { workspaceId },
		});
	};

	return (
		<div className="h-full w-full overflow-y-auto px-4 sm:px-6 pt-6 pb-16 max-w-5xl mx-auto flex flex-col justify-start gap-8 select-none">
			{/* Workspace Selection Section */}
			<div className="w-full flex flex-col gap-3">
				<div className="flex items-center justify-between px-1">
					<div className="flex items-center gap-2">
						<h2 className="text-xs font-medium uppercase tracking-wider text-[#909092]">
							Workspace
						</h2>
						{isFetching && !isLoading ? (
							<span className="w-1.5 h-1.5 rounded-full bg-[#909092] motion-safe:animate-pulse" />
						) : null}
					</div>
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
							<p className="text-[11px] text-[#909092] max-w-md">
								{error?.message || "Could not connect to the API server."}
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
							No workspace found
						</p>
						<p className="text-[11px] text-[#909092]">
							Create a workspace to begin organizing projects and tracking
							billable hours.
						</p>
						<button
							type="button"
							onClick={() => setIsCreateModalOpen(true)}
							title="Create workspace"
							aria-label="Create workspace"
							className="mt-2 w-8 h-8 rounded-[6px] text-white hover:bg-[#28282a] flex items-center justify-center transition-colors cursor-pointer"
						>
							<Plus className="w-4 h-4" />
						</button>
					</div>
				) : null}

				{/* Loaded Workspace Grid */}
				{!isLoading && !isError && workspaces.length > 0 ? (
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
						{workspaces.map((ws) => (
							<ReferenceCard
								key={ws.id}
								category={ws.category || "Freelance Workspace"}
								title={ws.name}
								description={
									ws.description ||
									"Workspace overview and active client projects."
								}
								badgeText={`$${ws.default_hourly_rate}/hr`}
								onClick={() => handleSelectWorkspace(ws.id)}
							/>
						))}
					</div>
				) : null}
			</div>

			{/* Create Workspace Modal */}
			<CreateWorkspaceModal
				isOpen={isCreateModalOpen}
				onClose={() => setIsCreateModalOpen(false)}
			/>
		</div>
	);
}

export default HomePage;
