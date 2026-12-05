import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, Check, Pencil, RefreshCw, X } from "lucide-react";
import {
	type FormEvent,
	type KeyboardEvent,
	useEffect,
	useRef,
	useState,
} from "react";
import { KanbanBoard } from "#/components/kanban/kanban-board";
import { WorkspaceUnavailable } from "#/components/shared/workspace-unavailable";
import { workspaceApiAvailable } from "#/lib/api/client";
import { useProjectQuery, useUpdateProjectMutation } from "#/lib/api/projects";

export const Route = createFileRoute(
	"/_authenticated/ws/$workspaceId/p/$projectId/",
)({
	component: workspaceApiAvailable
		? ProjectKanbanPage
		: () => <WorkspaceUnavailable title="Project" />,
});

const PROJECT_SKELETON = (
	<div className="h-full w-full p-8 flex flex-col gap-6 motion-safe:animate-pulse">
		<div className="h-10 w-48 bg-white/[0.05] rounded-xl" />
		<div className="flex gap-4">
			{[1, 2, 3, 4, 5].map((n) => (
				<div key={n} className="w-[290px] h-64 bg-[#111114] rounded-2xl" />
			))}
		</div>
	</div>
);

function ProjectKanbanPage() {
	const { workspaceId, projectId } = Route.useParams();

	// Server state via TanStack Query
	const {
		data: project,
		isLoading,
		isError,
		error,
		refetch,
	} = useProjectQuery(workspaceId, projectId);

	const updateProjectMutation = useUpdateProjectMutation(
		workspaceId,
		projectId,
	);

	const [isEditingHeader, setIsEditingHeader] = useState(false);
	const [editName, setEditName] = useState("");
	const [editDescription, setEditDescription] = useState("");

	const titleInputRef = useRef<HTMLInputElement>(null);
	const descriptionInputRef = useRef<HTMLInputElement>(null);
	const pendingFocusFieldRef = useRef<"title" | "description" | null>(null);

	// Sync edit inputs with server data only when not actively editing
	useEffect(() => {
		if (project && !isEditingHeader) {
			setEditName(project.name);
			setEditDescription(project.description || "");
		}
	}, [project, isEditingHeader]);

	// Focus requested field immediately when header enters edit mode
	useEffect(() => {
		if (!isEditingHeader || !pendingFocusFieldRef.current) return;
		const field = pendingFocusFieldRef.current;
		pendingFocusFieldRef.current = null;
		if (field === "title") {
			titleInputRef.current?.focus();
			titleInputRef.current?.select();
		} else {
			descriptionInputRef.current?.focus();
		}
	}, [isEditingHeader]);

	const startEditingHeader = (focusField: "title" | "description") => {
		if (project) {
			setEditName(project.name);
			setEditDescription(project.description || "");
		}
		pendingFocusFieldRef.current = focusField;
		setIsEditingHeader(true);
	};

	const cancelEditingHeader = () => {
		setIsEditingHeader(false);
		if (project) {
			setEditName(project.name);
			setEditDescription(project.description || "");
		}
	};

	const handleSaveHeader = () => {
		if (editName.trim() && project) {
			updateProjectMutation.mutate({
				name: editName.trim(),
				description: editDescription.trim() || null,
			});
			setIsEditingHeader(false);
		}
	};

	const handleFormSubmit = (e: FormEvent) => {
		e.preventDefault();
		handleSaveHeader();
	};

	// Inline editing cascading Enter behavior
	const handleTitleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "Enter") {
			if (e.nativeEvent.isComposing || e.keyCode === 229) return;
			e.preventDefault();
			descriptionInputRef.current?.focus();
			descriptionInputRef.current?.select();
		} else if (e.key === "Escape") {
			cancelEditingHeader();
		}
	};

	const handleDescriptionKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "Enter") {
			if (e.nativeEvent.isComposing || e.keyCode === 229) return;
			e.preventDefault();
			handleSaveHeader();
		} else if (e.key === "Escape") {
			cancelEditingHeader();
		}
	};

	if (isLoading) {
		return PROJECT_SKELETON;
	}

	if (isError || !project) {
		return (
			<div className="h-full w-full p-8 flex flex-col items-center justify-center gap-3 text-center">
				<AlertCircle className="w-8 h-8 text-rose-400" />
				<p className="text-sm font-medium text-rose-300">
					Could not load project
				</p>
				<p className="text-xs text-[#8e8e96]">
					{error?.message || "Project not found or unavailable."}
				</p>
				<button
					type="button"
					onClick={() => refetch()}
					className="h-8 px-3 rounded-lg bg-[#1c1c24] text-xs text-white flex items-center gap-1.5 cursor-pointer"
				>
					<RefreshCw className="w-3.5 h-3.5" />
					<span>Retry</span>
				</button>
			</div>
		);
	}

	return (
		<div className="h-full w-full overflow-y-auto px-4 sm:px-8 pt-8 pb-12 flex flex-col gap-6">
			{/* Header: Clean Typography without Logo Emblem, Inline Editable Title and Description */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
				{isEditingHeader ? (
					<form
						onSubmit={handleFormSubmit}
						className="flex-1 max-w-2xl flex flex-col gap-2 bg-[#121216] p-3 rounded-2xl"
					>
						<div className="flex items-center gap-2">
							<input
								ref={titleInputRef}
								type="text"
								aria-label="Project title"
								value={editName}
								onChange={(e) => setEditName(e.target.value)}
								onKeyDown={handleTitleKeyDown}
								placeholder="Project title..."
								className="w-full bg-[#18181f] text-2xl font-semibold text-[#f4f4f5] px-3 py-1.5 rounded-xl border-none outline-none focus:ring-1 focus:ring-emerald-500/50"
							/>
							<button
								type="submit"
								disabled={!editName.trim()}
								className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white transition-colors cursor-pointer shrink-0"
								title="Save changes"
								aria-label="Save changes"
							>
								<Check className="w-4 h-4" />
							</button>
							<button
								type="button"
								onClick={cancelEditingHeader}
								className="p-2 rounded-xl bg-[#202029] hover:bg-[#282834] text-[#a1a1aa] hover:text-white transition-colors cursor-pointer shrink-0"
								title="Cancel"
								aria-label="Cancel editing"
							>
								<X className="w-4 h-4" />
							</button>
						</div>

						<input
							ref={descriptionInputRef}
							type="text"
							aria-label="Project description"
							value={editDescription}
							onChange={(e) => setEditDescription(e.target.value)}
							onKeyDown={handleDescriptionKeyDown}
							placeholder="Project description..."
							className="w-full bg-[#18181f] text-xs text-[#a1a1aa] px-3 py-1.5 rounded-xl border-none outline-none focus:ring-1 focus:ring-emerald-500/50"
						/>
					</form>
				) : (
					<div className="group/hdr flex flex-col gap-0.5">
						<div className="flex items-center gap-2.5">
							<h1 className="text-2xl sm:text-3xl font-semibold text-[#f4f4f5] tracking-tight">
								{project.name}
							</h1>
							<button
								type="button"
								onClick={() => startEditingHeader("title")}
								title="Edit project title & description"
								aria-label="Edit project title and description"
								className="opacity-0 group-hover/hdr:opacity-100 focus-visible:opacity-100 p-1 rounded-md text-[#71717a] hover:text-white hover:bg-white/[0.04] transition-opacity cursor-pointer"
							>
								<Pencil className="w-3.5 h-3.5" />
							</button>
						</div>
						<button
							type="button"
							onClick={() => startEditingHeader("description")}
							className="text-left text-xs text-[#8e8e96] mt-0.5 cursor-pointer hover:text-[#d4d4d8] transition-colors"
						>
							{project.description || "Click to add project description..."}
						</button>
					</div>
				)}

				{/* Right metadata pill */}
				<div className="flex items-center gap-2 self-start sm:self-auto">
					<div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#16161b] text-xs font-medium text-[#d4d4d8]">
						<span className="flex items-center gap-1 text-emerald-400 font-mono text-[11px]">
							<span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />$
							{project.default_hourly_rate}/hr
						</span>
					</div>
				</div>
			</div>

			{/* Kanban Board Component */}
			<KanbanBoard project={project} />
		</div>
	);
}
