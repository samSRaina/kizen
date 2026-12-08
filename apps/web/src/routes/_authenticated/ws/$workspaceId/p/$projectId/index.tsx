import { createFileRoute } from "@tanstack/react-router";
import {
	type FormEvent,
	type KeyboardEvent,
	useEffect,
	useRef,
	useState,
} from "react";
import { KanbanBoard } from "#/components/kanban/kanban-board";
import { WorkspaceUnavailable } from "#/components/shared/workspace-unavailable";
import { projectApiAvailable } from "#/lib/api/client";
import { useProjectQuery, useUpdateProjectMutation } from "#/lib/api/projects";

export const Route = createFileRoute(
	"/_authenticated/ws/$workspaceId/p/$projectId/",
)({
	component: projectApiAvailable
		? ProjectKanbanPage
		: () => <WorkspaceUnavailable title="Project" />,
});

const PROJECT_SKELETON = (
	<div className="h-full w-full p-6 flex flex-col gap-5 motion-safe:animate-pulse">
		<div className="h-8 w-48 bg-white/[0.05] rounded-lg" />
		<div className="flex gap-3.5 overflow-hidden">
			{[1, 2, 3, 4, 5].map((n) => (
				<div
					key={n}
					className="w-[280px] h-64 shrink-0 bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] rounded-lg"
				/>
			))}
		</div>
	</div>
);

function ProjectKanbanPage() {
	const { workspaceId, projectId } = Route.useParams();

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

	useEffect(() => {
		if (project && !isEditingHeader) {
			setEditName(project.name);
			setEditDescription(project.description || "");
		}
	}, [project, isEditingHeader]);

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
			<div className="h-full w-full p-6 flex flex-col items-center justify-center gap-3 text-center">
				<p className="text-sm leading-[1.35] font-medium text-[var(--color-text-body)]">
					Could not load project
				</p>
				<p className="text-xs leading-[1.5] text-[var(--color-text-muted)] [text-wrap:pretty]">
					{error?.message || "Project not found or unavailable."}
				</p>
				<button
					type="button"
					onClick={() => refetch()}
					className="h-8 px-3 rounded-md bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] text-xs font-medium text-[var(--color-text-heading)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
				>
					Retry
				</button>
			</div>
		);
	}

	return (
		<div className="h-full w-full overflow-y-auto px-4 sm:px-6 pt-6 pb-12 flex flex-col gap-5">
			{/* Header: Inline Editable Title and Description */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-border-subtle)]">
				{isEditingHeader ? (
					<form
						onSubmit={handleFormSubmit}
						className="flex-1 max-w-2xl flex flex-col gap-2 bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] p-3 rounded-lg"
					>
						<div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
							<input
								ref={titleInputRef}
								type="text"
								aria-label="Project title"
								value={editName}
								onChange={(e) => setEditName(e.target.value)}
								onKeyDown={handleTitleKeyDown}
								placeholder="Project title…"
								className="w-full bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] text-base sm:text-xl font-semibold text-[var(--color-text-heading)] placeholder:text-[var(--color-text-muted)] px-3 py-1.5 rounded-md outline-none focus:border-[var(--color-border-focus)]"
							/>
							<div className="flex items-center gap-1.5 ms-auto shrink-0">
								<button
									type="submit"
									disabled={!editName.trim()}
									className="h-8 px-3 rounded-md bg-[var(--color-cta-bg)] hover:bg-[var(--color-cta-bg-hover)] disabled:opacity-40 text-xs font-medium text-[var(--color-cta-text)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
								>
									Save
								</button>
								<button
									type="button"
									onClick={cancelEditingHeader}
									className="h-8 px-3 rounded-md bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
								>
									Cancel
								</button>
							</div>
						</div>

						<input
							ref={descriptionInputRef}
							type="text"
							aria-label="Project description"
							value={editDescription}
							onChange={(e) => setEditDescription(e.target.value)}
							onKeyDown={handleDescriptionKeyDown}
							placeholder="Project description…"
							className="w-full bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] text-base sm:text-xs text-[var(--color-text-body)] placeholder:text-[var(--color-text-muted)] px-3 py-1.5 rounded-md outline-none focus:border-[var(--color-border-focus)]"
						/>
					</form>
				) : (
					<div className="flex flex-col items-start gap-1 min-w-0">
						<button
							type="button"
							onClick={() => startEditingHeader("title")}
							title="Edit project title"
							className="text-start text-[clamp(1.375rem,2.5vw,1.75rem)] leading-[1.2] font-semibold text-[var(--color-text-heading)] tracking-[-0.02em] break-words [text-wrap:balance] cursor-pointer hover:text-white transition-colors rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							{project.name}
						</button>
						<button
							type="button"
							onClick={() => startEditingHeader("description")}
							title="Edit project description"
							className="text-start text-[0.8125rem] leading-[1.5] text-[var(--color-text-muted)] [text-wrap:pretty] cursor-pointer hover:text-[var(--color-text-secondary)] transition-colors rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							{project.description || "Click to add project description…"}
						</button>
					</div>
				)}

				{/* Right metadata pill */}
				<div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
					<div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-xs font-medium text-[var(--color-text-secondary)]">
						<span className="font-mono tabular-nums text-[0.6875rem]">
							${project.default_hourly_rate}/hr
						</span>
					</div>
				</div>
			</div>

			{/* Kanban Board Component */}
			<KanbanBoard project={project} />
		</div>
	);
}
