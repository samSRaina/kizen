import { useNavigate } from "@tanstack/react-router";
import { AlertCircle, Briefcase, Plus, RefreshCw } from "lucide-react";
import { useState } from "react";
import { ReferenceCard } from "#/components/common/reference-card";
import { CreateWorkspaceModal } from "#/components/modals/create-workspace-modal";
import { useWorkspacesQuery } from "#/lib/api/workspaces";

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
			{/* Workspaces Selection Section */}
			<div className="w-full flex flex-col gap-3">
				<div className="flex items-center justify-between px-1">
					<div className="flex items-center gap-2">
						<Briefcase className="w-4 h-4 text-[#8e8e96]" />
						<h2 className="text-xs font-medium uppercase tracking-wider text-[#8e8e96]">
							Workspaces
						</h2>
						{isFetching && !isLoading ? (
							<span className="w-1.5 h-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse" />
						) : null}
					</div>
					<div className="flex items-center gap-2">
						<button
							type="button"
							onClick={() => setIsCreateModalOpen(true)}
							className="text-xs text-[#8e8e96] hover:text-[#f4f4f5] flex items-center gap-1 transition-colors cursor-pointer"
						>
							<Plus className="w-3.5 h-3.5 text-emerald-400" />
							<span>New Workspace</span>
						</button>
						<span className="text-xs text-[#52525b]">·</span>
					</div>
				</div>

				{/* Loading State */}
				{isLoading ? WORKSPACES_SKELETON : null}

				{/* Error State */}
				{isError ? (
					<div className="bg-[#181216] rounded-2xl p-6 flex flex-col items-center justify-center gap-3 text-center">
						<AlertCircle className="w-6 h-6 text-rose-400" />
						<div className="flex flex-col gap-1">
							<p className="text-xs font-medium text-rose-300">
								Failed to load workspaces
							</p>
							<p className="text-[11px] text-[#8e8e96] max-w-md">
								{error?.message || "Could not connect to the API server."}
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
							No workspaces found
						</p>
						<p className="text-[11px] text-[#71717a]">
							Create a workspace to begin organizing projects and tracking
							billable hours.
						</p>
						<button
							type="button"
							onClick={() => setIsCreateModalOpen(true)}
							className="mt-2 px-3 py-1.5 rounded-xl bg-white text-black text-xs font-medium hover:bg-zinc-200 transition-colors cursor-pointer flex items-center gap-1.5 shadow-md"
						>
							<Plus className="w-3.5 h-3.5" />
							<span>Create First Workspace</span>
						</button>
					</div>
				) : null}

				{/* Loaded Workspaces Grid */}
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
								badgeVariant="emerald"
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
